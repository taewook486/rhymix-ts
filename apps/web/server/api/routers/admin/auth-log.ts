/**
 * admin.authLog tRPC 라우터 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-008·009).
 *
 * `LoginAttempt` 를 읽는 인증 로그 조회와 기간 삭제. 새 테이블은 없다(design.md D4).
 *
 * - list : 결과 유형 필터 + IP·식별자·회원(아이디·이메일·이름·닉네임) 검색 + 페이지, 일치 회원 표시
 * - purge: "지금 − N×24시간" 보다 이른 행만 삭제. N 의 하한은 max(1, ceil(시간창(분)/1440)).
 *
 * 삭제 감사는 protectedAdminProcedure 의 auditLogger 가 AdminLog 로 남긴다(action = 프로시저 경로).
 * AdminLog.target 값('auth-log')은 REQ-MEMB-023 의 auditLogger 확장(M8)에서 채워진다.
 *
 * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-008, REQ-MEMB-009
 */
import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import type { Prisma } from '@prisma/client';
import { router, protectedAdminProcedure } from '../../trpc';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_WINDOW_MINUTES = 10;
const WINDOW_SETTING_KEY = 'member.login.failedAttemptWindowMinutes';
/** 회원 필드 검색이 identifier 후보로 펼치는 회원 수의 상한. 넘으면 앞쪽 회원만 쓴다. */
const MEMBER_MATCH_LIMIT = 500;
/** 삭제 기준 일수의 상한(100년). 더 큰 값은 cutoff 가 Date·DB 범위를 벗어난다. */
const MAX_PURGE_DAYS = 36500;

const ResultEnum = z.enum(['SUCCESS', 'INVALID_CREDENTIALS', 'STATUS_BLOCKED', 'RATE_LIMITED']);
const SearchFieldEnum = z.enum(['all', 'ip', 'identifier', 'userId', 'email', 'userName', 'nickName']);

type SettingsCtx = { prisma: Prisma.TransactionClient };

/**
 * 로그인 실패 집계 시간창(분). 저장값이 양의 정수가 아니면 login() 의 기본값(10)을 쓴다.
 * (login.ts 가 이 설정을 읽도록 잇는 일은 REQ-MEMB-017 몫이다 — 여기서는 삭제 하한 계산에만 쓴다.)
 */
async function readWindowMinutes(ctx: SettingsCtx): Promise<number> {
  const site = await ctx.prisma.site.findFirst({ orderBy: { id: 'asc' } });
  const siteId = site?.id ?? 1;
  const row = await ctx.prisma.siteSetting.findUnique({
    where: { siteId_key: { siteId, key: WINDOW_SETTING_KEY } },
  });
  const v = row?.value;
  return typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : DEFAULT_WINDOW_MINUTES;
}

/** 인증 로그 삭제가 허용하는 최소 일수 (design.md D4). */
function minPurgeDaysFor(windowMinutes: number): number {
  return Math.max(1, Math.ceil(windowMinutes / 1440));
}

export const adminAuthLogRouter = router({
  /** 인증 로그 목록 (REQ-MEMB-008). */
  list: protectedAdminProcedure
    .input(
      z.object({
        search: z.string().trim().max(200).optional(),
        searchField: SearchFieldEnum.default('all'),
        result: ResultEnum.optional(),
        page: z.number().int().min(1).default(1),
        pageSize: z.number().int().min(1).max(200).default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      const and: Prisma.LoginAttemptWhereInput[] = [];
      if (input.result) and.push({ result: input.result });
      /** 일치 회원이 상한에 닿아 일부만 검색했는지. */
      let truncated = false;

      if (input.search) {
        const q = input.search;
        const f = input.searchField;
        const or: Prisma.LoginAttemptWhereInput[] = [];
        if (f === 'all' || f === 'ip') or.push({ ip: { contains: q } });
        if (f === 'all' || f === 'identifier') or.push({ identifier: { contains: q, mode: 'insensitive' } });

        // 회원 정보로 검색 → 그 회원의 아이디·이메일을 identifier 후보로 (레거시의 member left join 과 같은 결과)
        const memberOr: Prisma.UserWhereInput[] = [];
        if (f === 'all' || f === 'userId') memberOr.push({ userId: { contains: q, mode: 'insensitive' } });
        if (f === 'all' || f === 'email') memberOr.push({ emailAddress: { contains: q, mode: 'insensitive' } });
        if (f === 'all' || f === 'userName') memberOr.push({ userName: { contains: q, mode: 'insensitive' } });
        if (f === 'all' || f === 'nickName') memberOr.push({ nickName: { contains: q, mode: 'insensitive' } });
        if (memberOr.length > 0) {
          const users = await ctx.prisma.user.findMany({
            where: { OR: memberOr },
            select: { userId: true, emailAddress: true },
            orderBy: { id: 'asc' },
            take: MEMBER_MATCH_LIMIT,
          });
          truncated = users.length === MEMBER_MATCH_LIMIT;
          const ids = [...new Set(users.flatMap((u) => [u.userId, u.emailAddress]))];
          if (ids.length > 0) or.push({ identifier: { in: ids } });
        }
        // 일치 회원이 없어 or 가 비면 "결과 없음"이어야 한다. Prisma 6 은 `OR: []` 를 `WHERE 1=1`(전체)로
        // 만들므로(2026-12-12 실측), 항상 거짓인 `id in []` 로 명시한다.
        and.push(or.length > 0 ? { OR: or } : { id: { in: [] } });
      }

      const where: Prisma.LoginAttemptWhereInput = { AND: and };

      const [total, rows, windowMinutes] = await Promise.all([
        ctx.prisma.loginAttempt.count({ where }),
        ctx.prisma.loginAttempt.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: input.pageSize,
          skip: (input.page - 1) * input.pageSize,
        }),
        readWindowMinutes(ctx),
      ]);

      // 이 페이지의 identifier 로만 회원을 찾는다 (아이디 일치가 이메일 일치보다 우선).
      const identifiers = [...new Set(rows.map((r) => r.identifier).filter((v): v is string => !!v))];
      const byLoginId = new Map<string, { id: number; loginId: string; nickName: string }>();
      const byEmail = new Map<string, { id: number; loginId: string; nickName: string }>();
      if (identifiers.length > 0) {
        const users = await ctx.prisma.user.findMany({
          where: { OR: [{ userId: { in: identifiers } }, { emailAddress: { in: identifiers } }] },
          select: { id: true, userId: true, emailAddress: true, nickName: true },
        });
        for (const u of users) {
          const m = { id: u.id, loginId: u.userId, nickName: u.nickName };
          byLoginId.set(u.userId, m);
          byEmail.set(u.emailAddress, m);
        }
      }

      const items = rows.map((r) => ({
        id: r.id,
        ip: r.ip,
        identifier: r.identifier,
        result: r.result,
        createdAt: r.createdAt,
        member: r.identifier ? (byLoginId.get(r.identifier) ?? byEmail.get(r.identifier) ?? null) : null,
      }));

      return {
        total,
        items,
        page: input.page,
        pageSize: input.pageSize,
        minPurgeDays: minPurgeDaysFor(windowMinutes),
        truncated,
      };
    }),

  /** 기간 삭제 (REQ-MEMB-009): N일보다 오래된 인증 로그를 지우고 건수를 돌려준다. */
  purge: protectedAdminProcedure
    .input(z.object({ days: z.number().int().max(MAX_PURGE_DAYS) }))
    .mutation(async ({ ctx, input }) => {
      const minDays = minPurgeDaysFor(await readWindowMinutes(ctx));
      if (input.days < minDays) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `삭제 기간은 ${minDays}일 이상이어야 합니다.`,
        });
      }
      const cutoff = new Date(Date.now() - input.days * DAY_MS);
      const { count } = await ctx.prisma.loginAttempt.deleteMany({
        where: { createdAt: { lt: cutoff } },
      });
      return { deleted: count, cutoff, minDays };
    }),
});
