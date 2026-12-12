/**
 * SPEC-LEGACY-PARITY-002 M1 회귀 테스트 — 댓글 포인트 지급 결과 고정(design.md D2).
 * 게시판 pointPerComment 가 0 / 양수 / NULL 일 때의 훅 호출을 고정한다.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const onCommentCreated = vi.fn().mockResolvedValue(undefined);

vi.mock('@rhymix-ts/point', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rhymix-ts/point')>();
  return { ...actual, pointHooks: { ...actual.pointHooks, onCommentCreated: (...a: unknown[]) => onCommentCreated(...a) } };
});

const DOC_CREATED = new Date('2026-12-01T00:00:00Z');

async function create(pointPerComment: number | null) {
  const { createComment } = await import('./service.js');
  const fakeDoc = { id: 10, boardId: 7, commentCount: 0, regdate: DOC_CREATED, board: { id: 7, permissions: {}, pointPerComment } };
  const mockTx = {
    comment: { create: vi.fn().mockResolvedValue({ id: 1, documentId: 10 }) },
    document: { update: vi.fn().mockResolvedValue(fakeDoc) },
  };
  const mockPrisma = {
    document: { findUniqueOrThrow: vi.fn().mockResolvedValue(fakeDoc) },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    $transaction: vi.fn(async (fn: (tx: any) => Promise<any>) => fn(mockTx)),
  };
  await createComment(
    { documentId: 10, content: '<p>hi</p>', authorId: 5, nickName: null, actor: { userGroupSrl: 1, isAdmin: false } },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { prisma: mockPrisma as any },
  );
}

// WSL2 /mnt/d 에서 첫 모듈 로드가 60초를 넘기는 일이 있어 파일 단위로 늘린다.
vi.setConfig({ testTimeout: 240_000 });

describe('댓글 작성 포인트 지급 회귀 (D2)', () => {
  beforeEach(() => onCommentCreated.mockClear());

  // M4: 금액 해석과 일수 제한은 훅으로 옮겼다. 호출부는 게시판 행과 부모 문서 작성 시각을 넘긴다.
  it.each([0, null, 3])('게시판 금액 %s → 게시판 행과 문서 작성 시각을 훅에 넘긴다', async (v) => {
    await create(v);
    expect(onCommentCreated).toHaveBeenCalledTimes(1);
    expect(onCommentCreated.mock.calls[0]?.[1]).toMatchObject({
      commentId: 1,
      authorId: 5,
      board: { id: 7, pointPerComment: v },
      documentCreatedAt: DOC_CREATED,
    });
  });
});
