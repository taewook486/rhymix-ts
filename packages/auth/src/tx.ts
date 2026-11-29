/**
 * 트랜잭션 수용 헬퍼 — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-003 원자적 저장).
 *
 * `PrismaClient` 를 받으면 자체 `$transaction` 을 열고, 호출자가 이미 연 트랜잭션 클라이언트
 * (`$transaction` 이 없는 클라이언트)를 받으면 그대로 실행한다. 이 경우 commit/rollback 책임은
 * 호출자에게 있으므로, 실패는 반환 코드가 아니라 예외로 호출자에게 알려야 롤백된다.
 * 판별 방식은 `session-revocation.ts` 의 `revokeAllSessions` 와 같다.
 */
import type { PrismaClient } from '@rhymix-ts/db';

export async function withTransaction<T>(
  prisma: PrismaClient,
  fn: (tx: PrismaClient) => Promise<T>,
): Promise<T> {
  if ('$transaction' in prisma && typeof prisma.$transaction === 'function') {
    return prisma.$transaction(async (tx) => fn(tx as PrismaClient));
  }
  return fn(prisma);
}
