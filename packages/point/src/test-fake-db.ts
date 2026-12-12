// 포인트 테스트용 메모리 DB — points 의 (sourceType, sourceId, memberId) 유니크를 흉내 낸다.
// PostgreSQL 처럼 sourceId 가 NULL 인 행은 서로 다른 것으로 본다.
import type { PrismaClient } from '@prisma/client';

export interface FakeRow {
  id: number;
  memberId: number;
  amount: number;
  reason: string;
  sourceType: string;
  sourceId: number | null;
  boardId: number | null;
}

type Where = Partial<Pick<FakeRow, 'sourceType' | 'sourceId' | 'memberId'>>;

export function makeFakeDb(config: Record<string, unknown> = {}, balances: Record<number, number> = {}) {
  const rows: FakeRow[] = [];
  const users = new Map<number, number>(Object.entries(balances).map(([k, v]) => [Number(k), v]));
  const state = { config: { id: 1, ...config } as Record<string, unknown> };
  const match = (row: FakeRow, where: Where) =>
    Object.entries(where).every(([k, v]) => row[k as keyof FakeRow] === v);

  const db = {
    sitePointConfig: { findUnique: async () => state.config },
    user: {
      findUnique: async ({ where }: { where: { id: number } }) =>
        users.has(where.id) ? { id: where.id, pointBalance: users.get(where.id)! } : null,
      update: async ({ where, data }: { where: { id: number }; data: { pointBalance: { increment?: number } } }) => {
        users.set(where.id, users.get(where.id)! + (data.pointBalance.increment ?? 0));
        return { pointBalance: users.get(where.id)! };
      },
    },
    point: {
      createMany: async ({ data }: { data: Omit<FakeRow, 'id'>[] }) => {
        let count = 0;
        for (const d of data) {
          const dup =
            d.sourceId != null &&
            rows.some((r) => r.sourceType === d.sourceType && r.sourceId === d.sourceId && r.memberId === d.memberId);
          if (dup) continue;
          rows.push({ ...d, id: rows.length + 1 });
          count++;
        }
        return { count };
      },
      findFirst: async ({ where }: { where: Where }) => rows.find((r) => match(r, where)) ?? null,
      findMany: async ({ where }: { where: Where }) => rows.filter((r) => match(r, where)),
    },
    $transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };

  return {
    prisma: db as unknown as PrismaClient,
    rows,
    state,
    balance: (memberId: number) => users.get(memberId),
  };
}
