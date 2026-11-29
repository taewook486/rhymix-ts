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

  it('게시판 금액 0 → 훅이 지급액 0 으로 호출되거나 호출되지 않는다(지급 없음)', async () => {
    await create(0);
    const paid = onDocumentCreated.mock.calls.filter((c) => (c[1] as { pointPerDocument: number }).pointPerDocument !== 0);
    expect(paid).toHaveLength(0);
  });

  it('게시판 금액 NULL → 지급 없음(0 과 같은 결과)', async () => {
    await create(null);
    const paid = onDocumentCreated.mock.calls.filter((c) => (c[1] as { pointPerDocument: number }).pointPerDocument !== 0);
    expect(paid).toHaveLength(0);
  });

  it('게시판 금액 5 → 작성자에게 5 지급 호출', async () => {
    await create(5);
    expect(onDocumentCreated).toHaveBeenCalledTimes(1);
    expect(onDocumentCreated.mock.calls[0]?.[1]).toMatchObject({ authorId: 5, boardId: 7, pointPerDocument: 5 });
  });

  it('게시판 금액 -3 → 차감 호출 금액 -3', async () => {
    await create(-3);
    expect(onDocumentCreated.mock.calls[0]?.[1]).toMatchObject({ pointPerDocument: -3 });
  });
});
