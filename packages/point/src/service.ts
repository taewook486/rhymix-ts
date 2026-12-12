// SPEC-POINT-001 REQ-POINT-003: PointService 핵심 로직
// @MX:ANCHOR (fan_in: 4) — add, subtract, getBalance, recompute 모두 이 클래스를 호출

import type { PrismaClient, Prisma } from '@prisma/client';
import { PointAmountInvalidError, PointMemberNotFoundError } from './errors';
import type {
  PointAddInput,
  PointHistoryQuery,
  PointSiteConfig,
  PointSourceTypeValue,
} from './schemas';
import { getSitePointConfig } from './config';

function encodeCursor(createdAt: Date, id: number): string {
  return Buffer.from(JSON.stringify({ createdAt: createdAt.toISOString(), id })).toString('base64url');
}

function decodeCursor(cursor: string): { createdAt: Date; id: number } {
  const { createdAt, id } = JSON.parse(Buffer.from(cursor, 'base64url').toString());
  return { createdAt: new Date(createdAt), id };
}

/** 레벨 = 잔액이 도달한 가장 높은 기준점의 단계(1부터), 최대 레벨까지. 기준점이 없으면 1 (design.md D7). */
export function computeLevel(
  balance: number,
  config: Pick<PointSiteConfig, 'levelSteps' | 'maxLevel'>,
): number {
  let level = 1;
  config.levelSteps.forEach((threshold, i) => {
    if (balance >= threshold) level = i + 1;
  });
  return Math.min(level, config.maxLevel);
}

export interface PointApplyInput {
  memberId: number;
  /** 부호 있는 금액. 음수는 차감. */
  amount: number;
  reason: string;
  sourceType: PointSourceTypeValue;
  sourceId: number | null;
  boardId?: number | null;
  /** 금액이 0 이어도 행을 남긴다(같은 원천의 재처리를 막는 표식). */
  marker?: boolean;
}

export class PointService {
  constructor(private prisma: PrismaClient) {}

  private db(tx?: Prisma.TransactionClient): PrismaClient | Prisma.TransactionClient {
    return tx ?? this.prisma;
  }

  // @MX:ANCHOR (fan_in: 3) — document.create, comment.create, signup.bonus 모두 호출
  async add(input: PointAddInput, tx?: Prisma.TransactionClient): Promise<number> {
    // amount validation
    if (!Number.isInteger(input.amount) || !Number.isFinite(input.amount)) {
      throw new PointAmountInvalidError(input.amount);
    }
    if (input.amount === 0) {
      return this.getBalance(input.memberId);
    }

    const db = this.db(tx);

    // member existence check
    const member = await db.user.findUnique({
      where: { id: input.memberId },
      select: { id: true, pointBalance: true },
    });
    if (!member) throw new PointMemberNotFoundError(input.memberId);

    // idempotency check (REQ-POINT-004)
    if (input.sourceId != null) {
      const existing = await db.point.findFirst({
        // memberId 까지 본다 — 같은 원천을 두 회원이 받는 경우(추천자·글쓴이)가 있다.
        where: { sourceType: input.sourceType as never, sourceId: input.sourceId, memberId: input.memberId },
        select: { id: true },
      });
      if (existing) {
        return member.pointBalance;
      }
    }

    // Create point row + update balance
    await db.point.create({
      data: {
        memberId: input.memberId,
        amount: input.amount,
        reason: input.reason,
        sourceType: input.sourceType as never,
        sourceId: input.sourceId ?? null,
        boardId: input.boardId ?? null,
      },
    });

    const updated = await db.user.update({
      where: { id: input.memberId },
      data: { pointBalance: { increment: input.amount } },
      select: { pointBalance: true },
    });

    return updated.pointBalance;
  }

  // @MX:ANCHOR (fan_in: 2) — purchase, file.upload 등에서 호출
  async subtract(
    input: Omit<PointAddInput, 'amount'> & { amount: number },
    tx?: Prisma.TransactionClient,
  ): Promise<number> {
    if (!Number.isInteger(input.amount) || !Number.isFinite(input.amount)) {
      throw new PointAmountInvalidError(input.amount);
    }
    if (input.amount === 0) {
      return this.getBalance(input.memberId);
    }

    const db = this.db(tx);

    const member = await db.user.findUnique({
      where: { id: input.memberId },
      select: { id: true, pointBalance: true },
    });
    if (!member) throw new PointMemberNotFoundError(input.memberId);

    // add 와 같은 멱등 검사 — 없으면 같은 원천의 두 번째 차감이 unique 오류로 터진다.
    if (input.sourceId != null) {
      const existing = await db.point.findFirst({
        where: { sourceType: input.sourceType as never, sourceId: input.sourceId, memberId: input.memberId },
        select: { id: true },
      });
      if (existing) return member.pointBalance;
    }

    // @MX:NOTE (REQ-POINT-005) — clampToZero 설정에 따른 차감 로직
    const config = await getSitePointConfig(this.prisma as PrismaClient);

    let actualAmount = input.amount;
    let reason = input.reason;

    if (!config.allowNegativeBalance) {
      const currentBalance = member.pointBalance;
      if (actualAmount > currentBalance) {
        actualAmount = currentBalance;
        reason = `${reason} (clamped from ${input.amount})`;
      }
    }

    await db.point.create({
      data: {
        memberId: input.memberId,
        amount: -actualAmount,
        reason,
        sourceType: input.sourceType as never,
        sourceId: input.sourceId ?? null,
        boardId: input.boardId ?? null,
      },
    });

    const updated = await db.user.update({
      where: { id: input.memberId },
      data: { pointBalance: { decrement: actualAmount } },
      select: { pointBalance: true },
    });

    return updated.pointBalance;
  }

  /**
   * 부호 있는 지급·차감 1건. (sourceType, sourceId, memberId) 가 이미 있으면 아무것도 하지 않는다.
   *
   * 중복 판정은 DB 유니크(`skipDuplicates`)가 하므로 동시 호출에도 1행만 남는다.
   * 음수는 `allowNegativeBalance` 가 꺼져 있으면 잔액까지만 깎는다(subtract 와 같은 규칙).
   *
   * @MX:ANCHOR: 포인트 엔진(hooks.ts)의 모든 지급·회수가 지나는 관문.
   * @MX:REASON: 원장 행과 잔액 갱신을 한 트랜잭션으로 묶어야 잔액이 원장과 어긋나지 않는다.
   * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-012, REQ-MEMB-014
   */
  async apply(
    input: PointApplyInput,
    tx?: Prisma.TransactionClient,
  ): Promise<{ applied: boolean; amount: number }> {
    const none = { applied: false, amount: 0 };
    if (!Number.isInteger(input.amount)) throw new PointAmountInvalidError(input.amount);
    if (input.amount === 0 && !input.marker) return none;

    const run = async (db: Prisma.TransactionClient) => {
      const member = await db.user.findUnique({
        where: { id: input.memberId },
        select: { id: true, pointBalance: true },
      });
      if (!member) return none; // 탈퇴한 글쓴이 등 — 지급할 대상이 없다

      let amount = input.amount;
      if (amount < 0) {
        const config = await getSitePointConfig(this.prisma);
        if (!config.allowNegativeBalance) {
          amount = -Math.min(-amount, Math.max(member.pointBalance, 0)) || 0;
        }
      }

      const { count } = await db.point.createMany({
        data: [
          {
            memberId: input.memberId,
            amount,
            reason: input.reason,
            sourceType: input.sourceType as never,
            sourceId: input.sourceId,
            boardId: input.boardId ?? null,
          },
        ],
        skipDuplicates: true,
      });
      if (count === 0) return none;

      if (amount !== 0) {
        await db.user.update({
          where: { id: input.memberId },
          data: { pointBalance: { increment: amount } },
        });
      }
      return { applied: true, amount };
    };

    return tx ? run(tx) : this.prisma.$transaction(run);
  }

  // @MX:ANCHOR (fan_in: 3) — admin UI, 포인트 조회, 차감 전 확인
  async getBalance(memberId: number): Promise<number> {
    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
      select: { pointBalance: true },
    });
    if (!member) throw new PointMemberNotFoundError(memberId);
    return member.pointBalance;
  }

  // @MX:ANCHOR (fan_in: 2) — admin UI, user profile
  async getHistory(query: PointHistoryQuery): Promise<{ items: unknown[]; nextCursor: string | null }> {
    const limit = query.limit ?? 20;
    const where: Record<string, unknown> = { memberId: query.memberId };
    if (query.sourceType) where.sourceType = query.sourceType;

    if (query.cursor) {
      const { createdAt, id } = decodeCursor(query.cursor);
      where.OR = [
        { createdAt: { lt: createdAt } },
        { createdAt, id: { lt: id } },
      ];
    }

    const items = await this.prisma.point.findMany({
      where: where as never,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    let nextCursor: string | null = null;
    if (items.length > limit) {
      items.pop();
      const last = items[items.length - 1];
      if (last) {
        nextCursor = encodeCursor(last.createdAt, last.id);
      }
    }

    return { items, nextCursor };
  }

  // SPEC-LEGACY-PARITY-002 REQ-MEMB-011: 잔액과 사이트 기준점으로 레벨을 계산한다.
  async getLevel(memberId: number): Promise<{ level: number; name: string; iconUrl: null; threshold: number }> {
    const [balance, config] = await Promise.all([this.getBalance(memberId), getSitePointConfig(this.prisma)]);
    const level = computeLevel(balance, config);
    // 아이콘 이미지 경로는 화면 작업(M5)에서 정한다.
    return { level, name: String(level), iconUrl: null, threshold: config.levelSteps[level - 1] ?? 0 };
  }

  // @MX:ANCHOR (fan_in: 2) — admin manual fix, 데이터 정합성 검사
  async recompute(memberId: number, tx?: Prisma.TransactionClient): Promise<number> {
    const db = this.db(tx);

    const result = await db.point.aggregate({
      where: { memberId },
      _sum: { amount: true },
    });

    const newBalance = result._sum.amount ?? 0;

    await db.user.update({
      where: { id: memberId },
      data: { pointBalance: newBalance },
    });

    return newBalance;
  }
}

export function createPointService(prisma: PrismaClient): PointService {
  return new PointService(prisma);
}
