/**
 * SPEC-LEGACY-PARITY-002 M1 회귀 테스트 — 게시판 문서 포인트 지급 결과 고정.
 *
 * 게시판 pointPerDocument 가 0 / 양수 / 음수 / NULL 일 때 포인트 훅 호출 여부와 금액을 고정한다.
 * NULL 은 "사이트 기본값 사용"이며 사이트 기본 금액 기본값이 0 이므로 지급 결과는 0 과 같다(design.md D2).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockPrismaClient } from '@rhymix-ts/test-utils';
import { makeBoard, makeDocument } from './__fixtures__.js';

const onDocumentCreated = vi.fn().mockResolvedValue(undefined);

vi.mock('@rhymix-ts/point', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rhymix-ts/point')>();
  return { ...actual, pointHooks: { ...actual.pointHooks, onDocumentCreated: (...a: unknown[]) => onDocumentCreated(...a) } };
});

async function create(pointPerDocument: number | null) {
  const { createDocument } = await import('./document.js');
  const mockPrisma = createMockPrismaClient();
  mockPrisma.board.findUniqueOrThrow.mockResolvedValue(
    makeBoard({ id: 7, moduleInstanceId: 3, permissions: {}, pointPerDocument } as never),
  );
  mockPrisma.document.create.mockResolvedValue(makeDocument({ id: 1, boardId: 7 }));
  mockPrisma.documentExtraKey.findMany.mockResolvedValue([]);
  mockPrisma.user.findUnique.mockResolvedValue(null);
  await createDocument(
    { moduleInstanceId: 3, authorId: 5, title: 't', content: '<p>x</p>', nickName: null },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { prisma: mockPrisma as any },
  );
}

// WSL2 /mnt/d 에서 첫 모듈 로드가 60초를 넘기는 일이 있어 파일 단위로 늘린다.
vi.setConfig({ testTimeout: 240_000 });

describe('문서 작성 포인트 지급 회귀 (D2)', () => {
  beforeEach(() => onDocumentCreated.mockClear());

  // M4: 금액 해석(게시판 값 → NULL 이면 사이트 기본값)은 훅으로 옮겼다. 호출부는 게시판 행을 넘긴다.
  it.each([0, null, 5, -3])('게시판 금액 %s → 작성자와 게시판 행을 훅에 넘긴다', async (v) => {
    await create(v);
    expect(onDocumentCreated).toHaveBeenCalledTimes(1);
    expect(onDocumentCreated.mock.calls[0]?.[1]).toMatchObject({
      documentId: 1,
      authorId: 5,
      board: { id: 7, pointPerDocument: v },
    });
  });
});
