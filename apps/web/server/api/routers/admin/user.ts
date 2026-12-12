/**
 * admin.user tRPC 라우터 — SPEC-ADMIN-001 Slice E-5.
 *                     SPEC-ADMIN-002 Slice 1C (REQ-ADMIN2-044, REQ-ADMIN2-045).
 *                     SPEC-ADMIN-002 Slice 2C (REQ-ADMIN2-152).
 *                     SPEC-ADMIN-002 Slice 3B (REQ-ADMIN2-056, REQ-ADMIN2-057).
 *
 * 회원 관리: list / get / update / bulk / create(직접 등록) / updateNickname /
 *           nicknameLog.list / deniedList.*.
 *
 * @MX:ANCHOR: [AUTO] admin.user.update — changeUserStatus 위임 단일 진입점.
 * @MX:REASON: 권한 검증 + status 변경 + 세션 무효화 + AuditLog 가 packages/auth 의
 *             changeUserStatus 한 곳에서 처리된다. 우회 경로 방지를 위해 반드시
 *             이 프로시저를 거쳐야 한다.
 * @MX:SPEC: SPEC-ADMIN-001 US-7, REQ-AUTH-020, SPEC-ADMIN-002 REQ-ADMIN2-152,
 *           REQ-ADMIN2-056, REQ-ADMIN2-057
 */
import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import type { Prisma } from '@prisma/client';
import { router, protectedAdminProcedure } from '../../trpc';
import {
  changeUserStatus,
  softDeleteUser,
  toggleAdminRole,
  revokeAllSessions,
  validateNickname,
  validatePasswordPolicy,
  COMMON_PASSWORDS,
} from '@rhymix-ts/auth';
import { hashPassword } from '@rhymix-ts/auth';
import type { PrismaClient } from '@rhymix-ts/db';

// UserStatus enum — Prisma schema 와 동기화
const UserStatusEnum = z.enum(['APPROVED', 'UNAUTHED', 'SUSPENDED', 'DENIED', 'DELETED']);

/**
 * SPEC-MEMBER-PARITY-001: lastLoginAt 검색어를 UTC 하루 범위(gte/lt)로 변환한다.
 *
 * lastLoginAt은 DateTime? 컬럼이라 Prisma DateTime 필터가 contains를 지원하지
 * 않는다(PrismaClientValidationError → admin.user.list 500 크래시). 날짜로
 * 파싱할 수 없는 입력이면 null을 반환한다.
 */
function parseSearchDayRange(searchQuery: string): { gte: Date; lt: Date } | null {
  const parsed = new Date(searchQuery.trim());
  if (Number.isNaN(parsed.getTime())) return null;
  const gte = new Date(parsed);
  gte.setUTCHours(0, 0, 0, 0);
  const lt = new Date(gte);
  lt.setUTCDate(lt.getUTCDate() + 1);
  return { gte, lt };
}

/**
 * SPEC-MEMBER-ADMIN-001 REQ-MADM-020~023: "기본 설정" 탭에서 저장한 닉네임 변경
 * 정책을 조회한다. `admin.settings.ts`의 getSiteSetting과 동일한 패턴이지만
 * 라우터 내부 헬퍼가 export되어 있지 않아 이 파일에서 최소한으로 재구현한다.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getNicknameChangeSettings(ctx: { prisma: Prisma.TransactionClient }) {
  const site = await ctx.prisma.site.findFirst({ orderBy: { id: 'asc' } });
  const siteId = site?.id ?? 1;

  const readValue = async (key: string) => {
    const setting = await ctx.prisma.siteSetting.findUnique({
      where: { siteId_key: { siteId, key } },
    });
    return setting ? setting.value : undefined;
  };

  const [changeAllowed, saveChangeLog, allowSpecialChars, allowedSpecialChars, allowSpacing] =
    await Promise.all([
      readValue('member.nickname.changeAllowed'),
      readValue('member.nickname.saveChangeLog'),
      readValue('member.nickname.allowSpecialChars'),
      readValue('member.nickname.allowedSpecialChars'),
      readValue('member.nickname.allowSpacing'),
    ]);

  return {
    changeAllowed: (changeAllowed as boolean | undefined) ?? true,
    saveChangeLog: (saveChangeLog as boolean | undefined) ?? true,
    nicknamePolicy: {
      allowSpecialChars: (allowSpecialChars as boolean | undefined) ?? false,
      allowedSpecialChars: (allowedSpecialChars as string | undefined) ?? '',
      allowSpacing: (allowSpacing as boolean | undefined) ?? false,
    },
  };
}

// ---------------------------------------------------------------------------
// SPEC-LEGACY-PARITY-002 M2 — 회원 상세 화면 저장 경로 (REQ-MEMB-002~007)
// ---------------------------------------------------------------------------

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const UpdateProfileInputSchema = z.object({
  userId: z.number().int().positive(),
  loginId: z.string().trim().min(1).max(80),
  emailAddress: z.string().trim().email().max(254),
  userName: z.string().trim().max(80).nullable(),
  nickName: z.string().min(1).max(40),
  status: z.enum(['APPROVED', 'SUSPENDED', 'DENIED', 'UNAUTHED']),
  isAdmin: z.boolean(),
  groupIds: z.array(z.number().int().positive()).max(100),
  allowMessages: z.boolean(),
  extraVars: z.record(z.union([z.string().max(2000), z.boolean()])).default({}),
  // 비워 두면 비밀번호를 바꾸지 않는다. auditLogger 가 키 이름의 "password" 를 보고 마스킹한다.
  newPassword: z.string().min(8).max(100).optional(),
  // 이용 제한 종료일 — 날짜만(시각 없음). 사이트 시간대 오늘 이하인 동안 로그인이 거부된다(design.md D3).
  restrictedUntil: z
    .string()
    .regex(DATE_ONLY)
    .refine((v) => new Date(`${v}T00:00:00.000Z`).toISOString().startsWith(v), '존재하지 않는 날짜입니다.')
    .nullable(),
  restrictionReason: z.string().max(500).nullable(),
  denyReason: z.string().max(500).nullable(),
  adminMemo: z.string().max(2000).nullable(),
});

export type UpdateProfileResult =
  | { ok: true; id: number }
  | { ok: false; code: string; errors: Record<string, string> };

/** 트랜잭션 안에서 기존 부품(changeUserStatus / toggleAdminRole)이 거부했음을 알려 롤백시키는 예외. */
class ProfileSaveRejected extends Error {
  constructor(
    readonly field: 'status' | 'isAdmin',
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const ADMIN_PART_MESSAGES: Record<string, string> = {
  LAST_ADMIN_PROTECTED: '마지막 관리자는 관리자 권한을 해제할 수 없습니다.',
  SELF_ACTION_DENIED: '자기 자신에 대해 허용되지 않는 변경입니다.',
  INVALID_STATUS_TRANSITION: '허용되지 않은 상태 변경입니다.',
  TARGET_NOT_FOUND: '대상 회원을 찾을 수 없습니다.',
  TARGET_ALREADY_DELETED: '이미 삭제된 회원입니다.',
};

/** JSON 값 비교용 — 키 순서와 무관하게 같은 내용이면 같다. */
function sameJson(a: unknown, b: unknown): boolean {
  const norm = (v: unknown): unknown =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)).map(([k, x]) => [k, norm(x)]))
      : v;
  return JSON.stringify(norm(a)) === JSON.stringify(norm(b));
}

/**
 * 사이트 비밀번호 보안수준 — "기본 설정" 탭이 저장한 `member.password.policyLevel`
 * (NORMAL | STRONG | VERY_STRONG). 가입·재설정 경로와 같은 키·같은 매핑이다.
 */
async function getPasswordPolicy(
  ctx: { prisma: Prisma.TransactionClient },
): Promise<'normal' | 'strong' | 'very_strong'> {
  const site = await ctx.prisma.site.findFirst({ orderBy: { id: 'asc' } });
  const siteId = site?.id ?? 1;
  const row = await ctx.prisma.siteSetting.findUnique({
    where: { siteId_key: { siteId, key: 'member.password.policyLevel' } },
  });
  return row?.value === 'VERY_STRONG' ? 'very_strong' : row?.value === 'STRONG' ? 'strong' : 'normal';
}

export interface CustomJoinFormField {
  key: string;
  label: string;
  type: string;
  required: boolean;
}

/** 가입 양식에서 관리자가 정의한 추가 항목(예약 키 email/password/nickname 제외). */
async function getCustomJoinFormFields(ctx: { prisma: Prisma.TransactionClient }): Promise<CustomJoinFormField[]> {
  const site = await ctx.prisma.site.findFirst({ orderBy: { id: 'asc' } });
  const siteId = site?.id ?? 1;
  const row = await ctx.prisma.siteSetting.findUnique({
    where: { siteId_key: { siteId, key: 'member.joinform.fields' } },
  });
  const fields = Array.isArray(row?.value)
    ? (row!.value as Array<{ key?: unknown; label?: unknown; type?: unknown; required?: unknown }>)
    : [];
  const reserved = new Set(['email', 'password', 'nickname']);
  return fields
    .filter((f): f is { key: string; label?: unknown; type?: unknown; required?: unknown } =>
      typeof f.key === 'string' && !reserved.has(f.key),
    )
    .map((f) => ({
      key: f.key,
      label: typeof f.label === 'string' ? f.label : f.key,
      type: typeof f.type === 'string' ? f.type : 'text',
      required: f.required === true,
    }));
}

export const adminUserRouter = router({
  /**
   * 회원 목록 + 총 count (US-7, 페이지네이션).
   *
   * REQ-ADMIN2-152: filterAdmin 파라미터로 최고관리자 필터링 지원.
   */
  list: protectedAdminProcedure
    .input(
      z.object({
        searchTarget: z.enum(['userId', 'emailAddress', 'nickName', 'phoneNumber', 'lastLoginAt', 'description']).optional(),
        searchQuery: z.string().optional(),
        status: UserStatusEnum.optional(),
        filterAdmin: z.boolean().optional(),
        sortBy: z.enum(['userId', 'emailAddress', 'nickName', 'createdAt', 'lastLoginAt']).optional(),
        sortOrder: z.enum(['asc', 'desc']).optional(),
        groupId: z.number().int().positive().optional(),
        page: z.number().int().positive().default(1),
        pageSize: z.number().int().positive().max(100).default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      // SPEC-MEMBER-PARITY-001: lastLoginAt(DateTime?)은 문자열 contains 필터를
      // 지원하지 않으므로 날짜 파싱 후 하루 범위(gte/lt) 필터로 분기한다.
      // 나머지 5개 문자열 필드는 기존 contains 로직을 유지한다.
      let searchWhere: Record<string, unknown> = {};
      if (input.searchQuery && input.searchTarget) {
        if (input.searchTarget === 'lastLoginAt') {
          const range = parseSearchDayRange(input.searchQuery);
          if (!range) {
            // 날짜로 파싱할 수 없는 검색어는 어떤 lastLoginAt과도 매칭될 수
            // 없다 — 크래시 대신 빈 결과를 반환한다(쿼리 생략).
            return { users: [], total: 0 };
          }
          searchWhere = { lastLoginAt: { gte: range.gte, lt: range.lt } };
        } else {
          searchWhere = {
            [input.searchTarget]: { contains: input.searchQuery, mode: 'insensitive' },
          };
        }
      }

      const where = {
        ...(input.status ? { status: input.status } : {}),
        ...(input.filterAdmin ? { isAdmin: true } : {}),
        ...(input.groupId ? { memberGroups: { some: { groupId: input.groupId } } } : {}),
        ...searchWhere,
      };

      // 정렬: sortBy가 없으면 createdAt 내림차순(기존 동작 유지)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const orderBy: any = input.sortBy
        ? { [input.sortBy]: input.sortOrder || 'asc' }
        : { createdAt: 'desc' };

      const [users, total] = await Promise.all([
        ctx.prisma.user.findMany({
          where,
          skip: (input.page - 1) * input.pageSize,
          take: input.pageSize,
          orderBy,
          select: {
            id: true,
            userId: true,
            nickName: true,
            emailAddress: true,
            status: true,
            isAdmin: true,
            lastLoginAt: true,
            createdAt: true,
          },
        }),
        ctx.prisma.user.count({ where }),
      ]);

      return { users, total };
    }),

  /**
   * 단일 회원 조회 (US-7).
   */
  get: protectedAdminProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .query(({ ctx, input }) =>
      // 전체 행을 돌려주면 passwordHash·2FA 비밀값까지 tRPC 로 나간다. 필요한 열만 고른다.
      ctx.prisma.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true,
          userId: true,
          emailAddress: true,
          userName: true,
          nickName: true,
          status: true,
          isAdmin: true,
          denied: true,
          allowMessages: true,
          pointBalance: true,
          lastLoginAt: true,
          lastLoginIp: true,
          createdAt: true,
          updatedAt: true,
          deletedAt: true,
        },
      }),
    ),

  /**
   * 회원 상세 화면용 조회 (SPEC-LEGACY-PARITY-002 REQ-MEMB-001, REQ-MEMB-007).
   *
   * `get` 은 비밀번호 해시를 포함한 전체 행을 돌려주므로 화면에는 쓰지 않는다. 필요한 열만 고르고,
   * 이용 제한·거부 사유·관리자 메모는 이 관리자 전용 프로시저로만 나간다.
   */
  getProfile: protectedAdminProcedure
    .input(z.object({ userId: z.number().int().positive() }))
    .query(async ({ ctx, input }) => {
      const u = await ctx.prisma.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true,
          userId: true,
          emailAddress: true,
          userName: true,
          nickName: true,
          status: true,
          isAdmin: true,
          allowMessages: true,
          extraVars: true,
          restrictedUntil: true,
          restrictionReason: true,
          denyReason: true,
          adminMemo: true,
          createdAt: true,
          lastLoginAt: true,
          lastLoginIp: true,
          pointBalance: true,
          groups: { select: { groupId: true } },
        },
      });
      if (!u) {
        throw new TRPCError({ code: 'NOT_FOUND', message: '회원을 찾을 수 없습니다.' });
      }
      const [customFields, nicknameSettings] = await Promise.all([
        getCustomJoinFormFields(ctx),
        getNicknameChangeSettings(ctx),
      ]);
      return {
        id: u.id,
        loginId: u.userId,
        emailAddress: u.emailAddress,
        userName: u.userName,
        nickName: u.nickName,
        status: u.status,
        isAdmin: u.isAdmin,
        allowMessages: u.allowMessages,
        extraVars: (u.extraVars ?? {}) as Record<string, unknown>,
        // @db.Date 는 UTC 자정 Date — 날짜 문자열(YYYY-MM-DD)로 내보낸다.
        restrictedUntil: u.restrictedUntil ? u.restrictedUntil.toISOString().slice(0, 10) : null,
        restrictionReason: u.restrictionReason,
        denyReason: u.denyReason,
        adminMemo: u.adminMemo,
        createdAt: u.createdAt,
        lastLoginAt: u.lastLoginAt,
        lastLoginIp: u.lastLoginIp,
        pointBalance: u.pointBalance,
        groupIds: u.groups.map((g) => g.groupId).sort((a, b) => a - b),
        customFields,
        nicknameChangeAllowed: nicknameSettings.changeAllowed,
      };
    }),

  /**
   * 회원 직접 등록 (REQ-ADMIN2-044).
   * 이메일 인증 우회, 비밀번호 해싱, 그룹 배정.
   * 비밀번호는 평문으로 저장되거나 로깅되지 않음 (REQ-ADMIN2-045).
   */
  create: protectedAdminProcedure
    .input(
      z.object({
        userId: z.string().min(1).max(80),
        emailAddress: z.string().email(),
        password: z.string().min(8).max(100),
        nickName: z.string().min(1).max(40),
        groupId: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // 비밀번호 해싱 (REQ-ADMIN2-045: 평문 비밀번호는 로그하지 않음)
      const passwordHash = await hashPassword(input.password);

      // 그룹 지정 없으면 기본 그룹 찾기
      let targetGroupId = input.groupId;
      if (!targetGroupId) {
        const defaultGroup = await ctx.prisma.memberGroup.findFirst({
          where: { isDefault: true },
        });
        targetGroupId = defaultGroup?.id;
      }

      // 회원 생성 (status: 'APPROVED'로 이메일 인증 절차를 우회한다 — User 모델에는
      // 별도의 emailVerifiedAt 컬럼이 없다)
      const user = await ctx.prisma.user.create({
        data: {
          userId: input.userId,
          emailAddress: input.emailAddress,
          passwordHash,
          nickName: input.nickName,
          status: 'APPROVED', // 관리자 직접 등록은 즉시 승인
        },
      });

      // 그룹 배정
      if (targetGroupId) {
        await ctx.prisma.memberGroupMember.create({
          data: {
            groupId: targetGroupId,
            userId: user.id,
          },
        });
      }

      // AdminLog는 auditLogger 미들웨어(트랜스포트 trpc.ts)가 자동으로 기록하며
      // 민감 키(password 등)는 거기서 일괄 마스킹한다 (REQ-ADMIN2-045) — 여기서 중복 기록하지 않는다.

      return {
        user: {
          id: user.id,
          userId: user.userId,
          emailAddress: user.emailAddress,
          nickName: user.nickName,
          status: user.status,
        },
        groupId: targetGroupId,
      };
    }),

  /**
   * 회원 상태 변경 (US-7, REQ-AUTH-020).
   * changeUserStatus 에 위임하여 세션 무효화 + AuditLog 를 원자적으로 처리한다.
   */
  update: protectedAdminProcedure
    .input(
      z.object({
        userId: z.number().int().positive(),
        status: UserStatusEnum,
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = Number(ctx.session.user.id);
      return changeUserStatus(
        {
          targetUserId: input.userId,
          newStatus: input.status as 'APPROVED' | 'SUSPENDED' | 'DENIED' | 'UNAUTHED',
          actorId,
        },
        { prisma: ctx.prisma },
      );
    }),

  /**
   * 회원 일괄 처리 (suspend / deny / approve / delete).
   */
  bulk: protectedAdminProcedure
    .input(
      z.object({
        ids: z.array(z.number().int().positive()).min(1).max(100),
        action: z.enum(['suspend', 'deny', 'approve', 'delete']),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = Number(ctx.session.user.id);
      const statusMap = {
        suspend: 'SUSPENDED',
        deny: 'DENIED',
        approve: 'APPROVED',
      } as const;

      const results = [];
      for (const id of input.ids) {
        if (input.action === 'delete') {
          results.push(
            await softDeleteUser({ targetUserId: id, actorId }, { prisma: ctx.prisma }),
          );
        } else {
          results.push(
            await changeUserStatus(
              {
                targetUserId: id,
                newStatus: statusMap[input.action],
                actorId,
              },
              { prisma: ctx.prisma },
            ),
          );
        }
      }

      return { processed: results.length };
    }),

  /**
   * 닉네임 변경 (REQ-ADMIN2-057, SPEC-MEMBER-ADMIN-001 REQ-MADM-020~023).
   *
   * User.nickName 변경과 NicknameChangeLog 기록을 하나의 트랜잭션으로 처리한다.
   * AdminLog는 auditLogger 미들웨어(트랜스포트 trpc.ts)가 모든 admin mutation 에 대해
   * 자동으로 기록하므로 여기서 중복 기록하지 않는다 (admin.user.create 와 동일 패턴).
   *
   * REQ-MADM-021: 닉네임 변경 허용이 꺼져 있으면(관리자 편집 경로 포함) 거부한다.
   * REQ-MADM-022: 기록 저장이 꺼져 있으면 NicknameChangeLog 행을 생성하지 않는다.
   * REQ-MADM-023: 특수문자/띄어쓰기 정책을 signup()과 동일한 validateNickname()으로 검증한다.
   *
   * @MX:SPEC: SPEC-ADMIN-002 REQ-ADMIN2-056, REQ-ADMIN2-057,
   *           SPEC-MEMBER-ADMIN-001 REQ-MADM-020, REQ-MADM-021, REQ-MADM-022, REQ-MADM-023
   */
  updateNickname: protectedAdminProcedure
    .input(
      z.object({
        userId: z.number().int().positive(),
        newNickName: z.string().min(1).max(40),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const actorId = Number(ctx.session.user.id);
      const settings = await getNicknameChangeSettings(ctx);

      // REQ-MADM-021: 닉네임 변경 허용 여부가 거짓이면(관리자 편집 경로 포함) 거부한다.
      if (!settings.changeAllowed) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: '현재 닉네임 변경이 허용되지 않습니다.',
        });
      }

      const existing = await ctx.prisma.user.findUnique({
        where: { id: input.userId },
        select: { id: true, nickName: true },
      });

      if (!existing) {
        throw new TRPCError({ code: 'NOT_FOUND', message: '회원을 찾을 수 없습니다.' });
      }

      if (existing.nickName === input.newNickName) {
        // 변경 사항이 없으면 이력을 남기지 않고 현재 값을 그대로 반환한다.
        return { id: existing.id, nickName: existing.nickName };
      }

      // REQ-MADM-023: 닉네임 특수문자/띄어쓰기 검증(가입 경로와 동일한 정책/함수 재사용).
      if (!validateNickname(input.newNickName, settings.nicknamePolicy)) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: '허용되지 않는 문자가 포함된 닉네임입니다.',
        });
      }

      try {
        const result = await ctx.prisma.$transaction(async (tx) => {
          const updated = await tx.user.update({
            where: { id: input.userId },
            data: { nickName: input.newNickName },
            select: { id: true, nickName: true },
          });

          // REQ-MADM-022: 기록 저장이 꺼져 있으면 NicknameChangeLog 행을 생성하지 않는다.
          if (settings.saveChangeLog) {
            await tx.nicknameChangeLog.create({
              data: {
                userId: input.userId,
                oldNickName: existing.nickName,
                newNickName: input.newNickName,
                changedByAdminId: actorId,
              },
            });
          }

          return updated;
        });

        return result;
      } catch (err) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((err as any)?.code === 'P2002') {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: '이미 사용 중인 닉네임입니다.',
          });
        }
        throw err;
      }
    }),

  /**
   * 회원 상세 화면의 "한 번에 저장" (SPEC-LEGACY-PARITY-002 REQ-MEMB-002~007, design.md D3·D6).
   *
   * 1) 쓰기 없이 전부 검증한다(중복 아이디·이메일·닉네임, 닉네임 정책·변경 허용, 그룹 존재, 추가 항목 키).
   *    하나라도 실패하면 어떤 값도 바꾸지 않고 필드별 오류를 돌려준다(REQ-MEMB-003).
   * 2) 한 트랜잭션에서 쓴다. 관리자 여부·상태는 toggleAdminRole / changeUserStatus 만 거쳐 바꾸고
   *    (마지막 관리자 보호·세션 무효화·감사 기록 유지, REQ-MEMB-006), 둘 다 같은 트랜잭션 클라이언트를 받는다.
   *    이 둘이 거부하면 예외로 트랜잭션을 되돌려 앞서 성공한 쓰기도 취소된다. 프로필 쓰기는 그 뒤에 온다.
   * 3) 새 비밀번호는 해시로만 저장하고 모든 세션을 무효화한다(REQ-MEMB-004).
   *
   * AdminLog 는 auditLogger 가 남기며 newPassword 는 마스킹된다. 대상 열(`user:<id>`)은 M8(REQ-MEMB-023) 몫이다.
   *
   * @MX:ANCHOR: [AUTO] 회원 정보 수정의 단일 쓰기 경로 — isAdmin/status 는 이 함수에서 직접 쓰지 않는다.
   * @MX:REASON: 직접 user.update({ isAdmin | status }) 를 쓰면 마지막 관리자 보호와 세션 무효화가 우회된다.
   * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-002, REQ-MEMB-003, REQ-MEMB-004, REQ-MEMB-005, REQ-MEMB-006, REQ-MEMB-007
   */
  updateProfile: protectedAdminProcedure
    .input(UpdateProfileInputSchema)
    .mutation(async ({ ctx, input }): Promise<UpdateProfileResult> => {
      const actorId = Number(ctx.session.user.id);

      const target = await ctx.prisma.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true,
          userId: true,
          emailAddress: true,
          userName: true,
          nickName: true,
          status: true,
          isAdmin: true,
          allowMessages: true,
          extraVars: true,
          restrictedUntil: true,
          restrictionReason: true,
          denyReason: true,
          adminMemo: true,
          groups: { select: { groupId: true } },
        },
      });
      if (!target) {
        throw new TRPCError({ code: 'NOT_FOUND', message: '회원을 찾을 수 없습니다.' });
      }
      if (target.status === 'DELETED') {
        return { ok: false, code: 'TARGET_ALREADY_DELETED', errors: { form: ADMIN_PART_MESSAGES.TARGET_ALREADY_DELETED! } };
      }

      // ---- 1) 검증 (쓰기 없음) -------------------------------------------------
      const errors: Record<string, string> = {};

      if (input.loginId !== target.userId) {
        const dup = await ctx.prisma.user.findFirst({
          where: { userId: input.loginId, id: { not: target.id } },
          select: { id: true },
        });
        if (dup) errors.loginId = '이미 사용 중인 아이디입니다.';
      }
      if (input.emailAddress !== target.emailAddress) {
        const dup = await ctx.prisma.user.findFirst({
          where: { emailAddress: input.emailAddress, id: { not: target.id } },
          select: { id: true },
        });
        if (dup) errors.emailAddress = '이미 사용 중인 이메일입니다.';
      }
      const nicknameSettings = await getNicknameChangeSettings(ctx);
      const nicknameChanged = input.nickName !== target.nickName;
      if (nicknameChanged) {
        if (!nicknameSettings.changeAllowed) {
          errors.nickName = '현재 닉네임 변경이 허용되지 않습니다.';
        } else if (!validateNickname(input.nickName, nicknameSettings.nicknamePolicy)) {
          errors.nickName = '허용되지 않는 문자가 포함된 닉네임입니다.';
        } else {
          const dup = await ctx.prisma.user.findFirst({
            where: { nickName: input.nickName, id: { not: target.id } },
            select: { id: true },
          });
          if (dup) errors.nickName = '이미 사용 중인 닉네임입니다.';
        }
      }

      const currentGroupIds = target.groups.map((g) => g.groupId).sort((a, b) => a - b);
      const nextGroupIds = [...new Set(input.groupIds)].sort((a, b) => a - b);
      const groupsChanged = !sameJson(currentGroupIds, nextGroupIds);
      if (groupsChanged && nextGroupIds.length > 0) {
        const found = await ctx.prisma.memberGroup.findMany({
          where: { id: { in: nextGroupIds } },
          select: { id: true },
        });
        if (found.length !== nextGroupIds.length) errors.groupIds = '존재하지 않는 그룹이 포함되어 있습니다.';
      }

      // 가입 추가 항목: 값이 바뀐 키는 가입 양식에 정의된 키여야 한다. 바뀌지 않은 기존 키는 그대로 둔다.
      const currentExtra = (target.extraVars ?? {}) as Record<string, unknown>;
      const changedExtraKeys = Object.keys(input.extraVars).filter(
        (k) => !sameJson(currentExtra[k], input.extraVars[k]),
      );
      if (changedExtraKeys.length > 0) {
        const allowed = new Set((await getCustomJoinFormFields(ctx)).map((f) => f.key));
        const bad = changedExtraKeys.filter((k) => !allowed.has(k));
        if (bad.length > 0) errors.extraVars = `가입 양식에 없는 항목입니다: ${bad.join(', ')}`;
      }

      // 새 비밀번호: 가입(signup)·재설정(password-reset)과 같은 정책을 해시 전에 적용한다(REQ-MEMB-004).
      if (input.newPassword) {
        if (COMMON_PASSWORDS.has(input.newPassword.toLowerCase())) {
          errors.newPassword = '너무 흔한 비밀번호입니다. 다른 비밀번호를 사용하세요.';
        } else if (!validatePasswordPolicy(input.newPassword, await getPasswordPolicy(ctx))) {
          errors.newPassword = '비밀번호가 사이트의 보안수준(숫자·특수문자 포함 요건)을 만족하지 않습니다.';
        }
      }

      if (Object.keys(errors).length > 0) {
        return { ok: false, code: 'VALIDATION_FAILED', errors };
      }

      // ---- 쓸 값 계산 ---------------------------------------------------------
      const data: Record<string, unknown> = {};
      if (input.loginId !== target.userId) data.userId = input.loginId;
      if (input.emailAddress !== target.emailAddress) data.emailAddress = input.emailAddress;
      if ((input.userName ?? null) !== (target.userName ?? null)) data.userName = input.userName;
      if (nicknameChanged) data.nickName = input.nickName;
      if (input.allowMessages !== target.allowMessages) data.allowMessages = input.allowMessages;
      if (changedExtraKeys.length > 0) data.extraVars = { ...currentExtra, ...input.extraVars };

      const nextRestrictedUntil = input.restrictedUntil ? new Date(`${input.restrictedUntil}T00:00:00.000Z`) : null;
      const currentRestrictedUntil = target.restrictedUntil ?? null;
      if ((nextRestrictedUntil?.getTime() ?? null) !== (currentRestrictedUntil?.getTime() ?? null)) {
        data.restrictedUntil = nextRestrictedUntil;
      }
      if (input.restrictionReason !== (target.restrictionReason ?? null)) data.restrictionReason = input.restrictionReason;
      if (input.denyReason !== (target.denyReason ?? null)) data.denyReason = input.denyReason;
      if (input.adminMemo !== (target.adminMemo ?? null)) data.adminMemo = input.adminMemo;

      if (input.newPassword) {
        data.passwordHash = await hashPassword(input.newPassword);
        data.passwordAlgo = 'argon2id';
        data.passwordChangedAt = new Date();
      }

      const statusChanged = input.status !== target.status;
      const adminChanged = input.isAdmin !== target.isAdmin;

      // ---- 2) 한 트랜잭션에서 쓰기 --------------------------------------------
      try {
        await ctx.prisma.$transaction(async (tx) => {
          // 거부될 수 있는 기존 부품이 먼저 — 거부되면 프로필 쓰기는 시작되지도 않는다.
          if (adminChanged) {
            const r = await toggleAdminRole(
              { targetUserId: target.id, setAdmin: input.isAdmin, actorId },
              { prisma: tx as unknown as PrismaClient },
            );
            if (!r.ok) {
              throw new ProfileSaveRejected('isAdmin', r.code, ADMIN_PART_MESSAGES[r.code] ?? '관리자 권한을 변경할 수 없습니다.');
            }
          }
          if (statusChanged) {
            const r = await changeUserStatus(
              { targetUserId: target.id, newStatus: input.status, actorId },
              { prisma: tx as unknown as PrismaClient },
            );
            if (!r.ok) {
              throw new ProfileSaveRejected('status', r.code, ADMIN_PART_MESSAGES[r.code] ?? '상태를 변경할 수 없습니다.');
            }
          }

          if (Object.keys(data).length > 0) {
            await tx.user.update({ where: { id: target.id }, data: data as Prisma.UserUpdateInput, select: { id: true } });
          }

          // REQ-MEMB-005: 닉네임 변경은 다른 닉네임 변경과 같은 저장 설정을 따른다.
          if (nicknameChanged && nicknameSettings.saveChangeLog) {
            await tx.nicknameChangeLog.create({
              data: {
                userId: target.id,
                oldNickName: target.nickName,
                newNickName: input.nickName,
                changedByAdminId: actorId,
              },
            });
          }

          if (groupsChanged) {
            await tx.memberGroupMember.deleteMany({ where: { userId: target.id } });
            if (nextGroupIds.length > 0) {
              await tx.memberGroupMember.createMany({
                data: nextGroupIds.map((groupId) => ({ groupId, userId: target.id })),
              });
            }
          }

          // REQ-MEMB-004: 비밀번호를 바꾸면 기존 세션을 모두 무효화한다(같은 트랜잭션).
          if (input.newPassword) {
            await revokeAllSessions(target.id, 'PASSWORD_CHANGED', { prisma: tx, actorId });
          }
        });
      } catch (err) {
        if (err instanceof ProfileSaveRejected) {
          return { ok: false, code: err.code, errors: { [err.field]: err.message } };
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        if ((err as any)?.code === 'P2002') {
          // 검증과 쓰기 사이에 다른 요청이 같은 값을 차지한 경우.
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const meta = String(((err as any).meta?.target ?? '') as string);
          const field = /email/i.test(meta) ? 'emailAddress' : /nick/i.test(meta) ? 'nickName' : 'loginId';
          return { ok: false, code: 'VALIDATION_FAILED', errors: { [field]: '이미 사용 중인 값입니다.' } };
        }
        throw err;
      }

      return { ok: true, id: target.id };
    }),

  /**
   * 닉네임 변경 이력 조회 (REQ-ADMIN2-056).
   *
   * admin.log.list 와 동일한 { total, items, page, pageSize } 페이지네이션 형태를 따른다.
   */
  nicknameLog: router({
    list: protectedAdminProcedure
      .input(
        z.object({
          userId: z.number().int().positive().optional(),
          page: z.number().int().min(1).default(1),
          pageSize: z.number().int().min(1).max(200).default(50),
        }),
      )
      .query(async ({ ctx, input }) => {
        const where = input.userId ? { userId: input.userId } : {};

        const [total, items] = await Promise.all([
          ctx.prisma.nicknameChangeLog.count({ where }),
          ctx.prisma.nicknameChangeLog.findMany({
            where,
            orderBy: { changedAt: 'desc' },
            take: input.pageSize,
            skip: (input.page - 1) * input.pageSize,
            include: {
              user: { select: { id: true, userId: true, nickName: true } },
            },
          }),
        ]);

        return { total, items, page: input.page, pageSize: input.pageSize };
      }),

    /**
     * 기간 삭제 (SPEC-LEGACY-PARITY-002 REQ-MEMB-009).
     *
     * "지금 − N×24시간" 보다 이른 기록만 지우고 건수를 돌려준다. 닉네임 변경 기록은 로그인 실패
     * 집계와 무관하므로 최소 1일만 적용한다(design.md D4). 감사는 auditLogger 가 남긴다.
     */
    purge: protectedAdminProcedure
      .input(z.object({ days: z.number().int().max(36500) }))
      .mutation(async ({ ctx, input }) => {
        if (input.days < 1) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: '삭제 기간은 1일 이상이어야 합니다.',
          });
        }
        const cutoff = new Date(Date.now() - input.days * 24 * 60 * 60 * 1000);
        const { count } = await ctx.prisma.nicknameChangeLog.deleteMany({
          where: { changedAt: { lt: cutoff } },
        });
        return { deleted: count, cutoff };
      }),
  }),

  deniedList: router({
    /**
     * DeniedIdentifier 목록 조회.
     */
    list: protectedAdminProcedure
      .input(z.object({ type: z.string().optional() }))
      .query(({ ctx, input }) =>
        ctx.prisma.deniedIdentifier.findMany({
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          where: input.type ? { kind: input.type as any } : undefined,
          orderBy: { id: 'desc' },
        }),
      ),

    /**
     * DeniedIdentifier 추가 (USER_ID, NICK_NAME).
     *
     * REQ-MADM-006: 이미 존재하는 (kind, pattern) 조합을 다시 등록하려는 요청은
     * 위반된 필드(kind, pattern)와 기존 등록된 값을 오류 메시지에 명시하여 거부한다.
     * 어떤 행도 부분 반영되지 않는다(Prisma unique 제약이 원자적으로 보장).
     */
    add: protectedAdminProcedure
      .input(
        z.object({
          type: z.enum(['USER_ID', 'NICK_NAME']),
          pattern: z.string().min(1, '패턴을 입력하세요.'),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        try {
          return await ctx.prisma.deniedIdentifier.create({
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            data: { kind: input.type as any, pattern: input.pattern },
          });
        } catch (err) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          if ((err as any)?.code === 'P2002') {
            const existing = await ctx.prisma.deniedIdentifier.findFirst({
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              where: { kind: input.type as any, pattern: input.pattern },
            });
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: `이미 등록된 조합입니다. kind=${input.type}, pattern=${input.pattern}${
                existing ? ` (기존 등록값: kind=${existing.kind}, pattern=${existing.pattern})` : ''
              }`,
            });
          }
          throw err;
        }
      }),

    /**
     * DeniedIdentifier 삭제.
     */
    remove: protectedAdminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.prisma.deniedIdentifier.delete({ where: { id: input.id } }),
      ),
  }),

  /**
   * SPEC-MEMBER-ADMIN-001 Slice E: 이메일 호스트 관리 (REQ-MADM-028~035).
   */
  emailHost: router({
    /**
     * ManagedEmailHost 목록 조회 (REQ-MADM-029).
     */
    list: protectedAdminProcedure
      .input(z.object({ policy: z.enum(['ALLOW', 'DENY']).optional() }))
      .query(({ ctx, input }) =>
        ctx.prisma.managedEmailHost.findMany({
          where: input.policy ? { policy: input.policy } : undefined,
          orderBy: { id: 'desc' },
        }),
      ),

    /**
     * ManagedEmailHost 추가 (REQ-MADM-030).
     *
     * REQ-MADM-031: 이미 존재하는 (siteId, host, policy) 조합을 다시 등록하려는 요청은
     * 위반된 필드(host, policy)와 기존 등록된 값을 오류 메시지에 명시하여 거부한다.
     * 어떤 행도 부분 반영되지 않는다(Prisma unique 제약이 원자적으로 보장).
     */
    add: protectedAdminProcedure
      .input(
        z.object({
          host: z.string().min(1, '호스트를 입력하세요.').max(254, '호스트는 254자 이하여야 합니다.'),
          policy: z.enum(['ALLOW', 'DENY']),
          reason: z.string().max(500, '사유는 500자 이하여야 합니다.').optional(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        try {
          return await ctx.prisma.managedEmailHost.create({
            data: {
              host: input.host,
              policy: input.policy,
              reason: input.reason,
            },
          });
        } catch (err) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          if ((err as any)?.code === 'P2002') {
            const existing = await ctx.prisma.managedEmailHost.findFirst({
              where: { host: input.host, policy: input.policy },
            });
            throw new TRPCError({
              code: 'BAD_REQUEST',
              message: `이미 등록된 조합입니다. host=${input.host}, policy=${input.policy}${
                existing ? ` (기존 등록값: host=${existing.host}, policy=${existing.policy})` : ''
              }`,
            });
          }
          throw err;
        }
      }),

    /**
     * ManagedEmailHost 삭제 (REQ-MADM-031).
     */
    remove: protectedAdminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        ctx.prisma.managedEmailHost.delete({ where: { id: input.id } }),
      ),
  }),
});
