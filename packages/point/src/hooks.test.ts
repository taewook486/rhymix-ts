// SPEC-POINT-001 · SPEC-LEGACY-PARITY-002 M4 (AC-MEMB-012·013·014·015)
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { pointHooks } from './hooks';
import { makeFakeDb } from './test-fake-db';

const NOW = new Date('2026-12-12T12:00:00Z');
const DAY = 86_400_000;
const ago = (days: number, extraMs = 0) => new Date(NOW.getTime() - days * DAY - extraMs);
const MIN = 60_000;

const ACTOR = 1;
const AUTHOR = 2;

// AC-MEMB-012 표의 사이트 기본값·일수 제한
const AC_CONFIG = {
  actionAmounts: {
    login_point: 5,
    insert_document: 10,
    insert_comment: 3,
    upload_file: 2,
    download_file: -1,
    download_file_author: 1,
    read_document: 1,
    read_document_author: 1,
    voter: 1,
    voted: 2,
    blamer: -1,
    blamed: -2,
    voter_comment: 1,
    voted_comment: 2,
    blamer_comment: -1,
    blamed_comment: -2,
  },
  actionDayLimits: {
    insert_comment: 30,
    read_document: 7,
    read_document_author: 14,
    voter: 7,
    voted: 7,
    blamer: 7,
    blamed: 7,
    voter_comment: 7,
    voted_comment: 7,
    blamer_comment: 7,
    blamed_comment: 7,
  },
};

const fake = (extra: Record<string, unknown> = {}, balances: Record<number, number> = { [ACTOR]: 100, [AUTHOR]: 100 }) =>
  makeFakeDb({ ...AC_CONFIG, ...extra }, balances);

const read = (
  db: ReturnType<typeof makeFakeDb>,
  createdAt: Date,
  over: Partial<{ readerId: number | null; isNotice: boolean; isAdmin: boolean; documentId: number }> = {},
) =>
  pointHooks.onDocumentRead(db.prisma, {
    readerId: over.readerId === undefined ? ACTOR : over.readerId,
    isAdmin: over.isAdmin ?? false,
    document: { id: over.documentId ?? 50, authorId: AUTHOR, createdAt, isNotice: over.isNotice ?? false },
    board: { id: 1 },
  });

const vote = (
  db: ReturnType<typeof makeFakeDb>,
  target: 'document' | 'comment',
  isUp: boolean,
  createdAt: Date,
  voteId = 900,
  voterId = ACTOR,
) =>
  pointHooks.onVoteCast(db.prisma, {
    target,
    voteId,
    voterId,
    authorId: AUTHOR,
    isUp,
    board: { id: 1 },
    targetCreatedAt: createdAt,
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe('AC-MEMB-012 행위별 기본 포인트', () => {
  it('login_point: 같은 날(사이트 시간대) 두 번째는 0, 23:59 → 다음 날 00:01 은 다시 5', async () => {
    const db = fake();
    const login = (iso: string) =>
      pointHooks.onLogin(db.prisma, { memberId: ACTOR, timeZone: 'Asia/Seoul', now: new Date(iso) });
    await login('2026-12-12T14:59:00Z'); // KST 12-12 23:59
    await login('2026-12-12T14:59:30Z');
    expect(db.balance(ACTOR)).toBe(105);
    await login('2026-12-12T15:01:00Z'); // KST 12-13 00:01 (UTC 는 같은 날)
    expect(db.balance(ACTOR)).toBe(110);
  });

  it('insert_document 10 · upload_file 2', async () => {
    const db = fake();
    await pointHooks.onDocumentCreated(db.prisma, { documentId: 1, authorId: ACTOR, board: { id: 1 } });
    await pointHooks.onFileUploaded(db.prisma, { id: 1, memberId: String(ACTOR) });
    expect(db.balance(ACTOR)).toBe(112);
  });

  it.each([
    [30, 0, 3],
    [30, -MIN, 3],
    [30, MIN, 0],
  ])('insert_comment 3: 부모 문서가 %i일 %i ms 지남 → %i', async (days, extra, gain) => {
    const db = fake();
    await pointHooks.onCommentCreated(db.prisma, {
      commentId: 1,
      authorId: ACTOR,
      board: { id: 1 },
      documentCreatedAt: ago(days, extra),
    });
    expect(db.balance(ACTOR)).toBe(100 + gain);
  });

  it('download_file −1 / download_file_author +1, 같은 첨부는 회원당 1번, 다른 회원은 글쓴이에게 다시 +1', async () => {
    const db = fake({}, { [ACTOR]: 100, [AUTHOR]: 100, 3: 100 });
    const download = (downloaderId: number) =>
      pointHooks.onFileDownload(db.prisma, {
        downloaderId,
        isAdmin: false,
        attachment: { id: 7, memberId: String(AUTHOR) },
      });
    await download(ACTOR);
    await download(ACTOR);
    expect([db.balance(ACTOR), db.balance(AUTHOR)]).toEqual([99, 101]);
    await download(3);
    expect([db.balance(3), db.balance(AUTHOR)]).toEqual([99, 102]);
  });

  it.each([
    ['7일 − 1분', 7, -MIN, 1, 1],
    ['7일 + 1분', 7, MIN, 0, 1],
    ['14일 − 1분', 14, -MIN, 0, 1],
    ['14일 + 1분', 14, MIN, 0, 0],
  ])('read_document: %s', async (_label, days, extra, reader, author) => {
    const db = fake();
    await read(db, ago(days, extra));
    expect([db.balance(ACTOR)! - 100, db.balance(AUTHOR)! - 100]).toEqual([reader, author]);
  });

  it('read_document: 공지 제외가 켜지면 공지 읽기는 0 / 0', async () => {
    const db = fake({ readExceptNotice: true, readAuthorExceptNotice: true });
    await read(db, ago(0), { isNotice: true });
    expect(db.rows).toHaveLength(0);
  });

  it('read_document: 같은 회원의 재조회는 지급하지 않고, 다른 회원이 읽으면 글쓴이에게 다시 지급한다', async () => {
    const db = fake({}, { [ACTOR]: 100, [AUTHOR]: 100, 3: 100 });
    await read(db, ago(0));
    await read(db, ago(0));
    await read(db, ago(0), { readerId: 3 });
    expect([db.balance(ACTOR), db.balance(3), db.balance(AUTHOR)]).toEqual([101, 101, 102]);
  });

  it('read_document: 자기 글·비회원 조회는 지급이 없다', async () => {
    const db = fake();
    await read(db, ago(0), { readerId: AUTHOR });
    await read(db, ago(0), { readerId: null });
    expect(db.rows).toHaveLength(0);
  });

  it.each([
    ['document', true, 1, 2],
    ['document', false, -1, -2],
    ['comment', true, 1, 2],
    ['comment', false, -1, -2],
  ] as const)('%s 추천(up=%s): 추천자 %i, 글쓴이 %i — 2행이 모두 생긴다', async (target, isUp, voter, voted) => {
    const db = fake();
    await vote(db, target, isUp, ago(7, -MIN));
    expect(db.rows.map((r) => [r.memberId, r.amount])).toEqual([
      [ACTOR, voter],
      [AUTHOR, voted],
    ]);
    expect(new Set(db.rows.map((r) => `${r.sourceType}:${r.sourceId}`)).size).toBe(1);
  });

  it.each(['document', 'comment'] as const)('%s 추천: 대상이 7일 + 1분 지나면 양쪽 0', async (target) => {
    const db = fake();
    await vote(db, target, true, ago(7, MIN));
    expect(db.rows).toHaveLength(0);
  });

  it('일수 제한은 각자 판단한다: voter 7일 · voted 14일', async () => {
    const db = fake({ actionDayLimits: { ...AC_CONFIG.actionDayLimits, voted: 14 } });
    await vote(db, 'document', true, ago(7, MIN));
    expect(db.rows.map((r) => [r.memberId, r.amount])).toEqual([[AUTHOR, 2]]);
  });

  it('자기 글 추천은 지급이 없다', async () => {
    const db = fake();
    await vote(db, 'document', true, ago(0), 900, AUTHOR);
    expect(db.rows).toHaveLength(0);
  });

  it('추천 취소는 양쪽을 회수 행으로 되돌리고, 두 번 불려도 회수 행은 1번만', async () => {
    const db = fake();
    await vote(db, 'document', true, ago(0));
    await pointHooks.onVoteRemoved(db.prisma, { target: 'document', voteId: 900, isUp: true });
    await pointHooks.onVoteRemoved(db.prisma, { target: 'document', voteId: 900, isUp: true });
    expect([db.balance(ACTOR), db.balance(AUTHOR)]).toEqual([100, 100]);
    expect(db.rows.filter((r) => r.sourceType === 'VOTE_REVOKE')).toHaveLength(2);
    expect(db.rows.filter((r) => r.sourceType === 'VOTE')).toHaveLength(2); // 지급 행은 남는다
  });
});

describe('AC-MEMB-013 게시판별 덮어쓰기', () => {
  it('NULL 게시판은 사이트 기본 10, 0 게시판은 0, 50 게시판은 50', async () => {
    const db = fake();
    for (const [documentId, value] of [
      [1, null],
      [2, 0],
      [3, 50],
    ] as const) {
      await pointHooks.onDocumentCreated(db.prisma, {
        documentId,
        authorId: ACTOR,
        board: { id: documentId, pointPerDocument: value },
      });
    }
    expect(db.rows.map((r) => [r.sourceId, r.amount])).toEqual([
      [1, 10],
      [3, 50],
    ]);
  });

  it('게시판 voted_comment 5 는 그 게시판의 댓글 추천에만 적용된다', async () => {
    const db = fake();
    await pointHooks.onVoteCast(db.prisma, {
      target: 'comment',
      voteId: 1,
      voterId: ACTOR,
      authorId: AUTHOR,
      isUp: true,
      board: { id: 3, pointOverrides: { voted_comment: 5 } },
      targetCreatedAt: ago(0),
    });
    await vote(db, 'comment', true, ago(0), 2);
    expect(db.rows.filter((r) => r.memberId === AUTHOR).map((r) => r.amount)).toEqual([5, 2]);
  });
});

describe('AC-MEMB-014 삭제 시 회수', () => {
  const written = async (revert: boolean) => {
    const db = fake({ revertDocumentOnDelete: revert, revertCommentOnDelete: revert, revertUploadOnDelete: revert });
    await pointHooks.onDocumentCreated(db.prisma, { documentId: 1, authorId: ACTOR, board: { id: 1 } });
    await pointHooks.onCommentCreated(db.prisma, {
      commentId: 1,
      authorId: ACTOR,
      board: { id: 1 },
      documentCreatedAt: NOW,
    });
    await pointHooks.onFileUploaded(db.prisma, { id: 1, memberId: String(ACTOR) });
    return db;
  };

  it.each([
    ['DOCUMENT', 10],
    ['COMMENT', 3],
    ['FILE_UPLOAD', 2],
  ] as const)('%s 삭제를 두 번 처리해도 %i 점을 한 번만 회수하고 오류가 없다', async (kind, amount) => {
    const db = await written(true);
    const before = db.balance(ACTOR)!;
    await pointHooks.onContentDeleted(db.prisma, { kind, ids: [1] });
    await pointHooks.onContentDeleted(db.prisma, { kind, ids: [1] });
    expect(db.balance(ACTOR)).toBe(before - amount);
    expect(db.rows.filter((r) => r.sourceType === `${kind}_REVOKE`)).toHaveLength(1);
  });

  it.each(['DOCUMENT', 'COMMENT', 'FILE_UPLOAD'] as const)('%s 회수가 꺼져 있으면 잔액 그대로', async (kind) => {
    const db = await written(false);
    const before = db.balance(ACTOR);
    await pointHooks.onContentDeleted(db.prisma, { kind, ids: [1] });
    expect(db.balance(ACTOR)).toBe(before);
  });

  it('여러 건 중 지급 기록이 없는 것이 있어도 나머지를 회수한다', async () => {
    const db = await written(true);
    await pointHooks.onContentDeleted(db.prisma, { kind: 'DOCUMENT', ids: [999, 1, 998] });
    expect(db.rows.filter((r) => r.sourceType === 'DOCUMENT_REVOKE').map((r) => r.sourceId)).toEqual([1]);
  });

  it('잔액이 모자라 0 점으로 깎여도 회수 행은 남아 다시 회수하지 않는다', async () => {
    const db = fake({ revertDocumentOnDelete: true }, { [ACTOR]: 0 });
    await pointHooks.onDocumentCreated(db.prisma, { documentId: 1, authorId: ACTOR, board: { id: 1 } });
    await db.prisma.user.update({ where: { id: ACTOR }, data: { pointBalance: { increment: -10 } } });
    await pointHooks.onContentDeleted(db.prisma, { kind: 'DOCUMENT', ids: [1] });
    await db.prisma.user.update({ where: { id: ACTOR }, data: { pointBalance: { increment: 50 } } });
    await pointHooks.onContentDeleted(db.prisma, { kind: 'DOCUMENT', ids: [1] });
    expect(db.balance(ACTOR)).toBe(50);
  });
});

describe('AC-MEMB-015 포인트 부족 시 제한', () => {
  const cost = { actionAmounts: { download_file: -20, read_document: -20 } };
  const download = (db: ReturnType<typeof makeFakeDb>, downloaderId: number | null, isAdmin = false) =>
    pointHooks.onFileDownload(db.prisma, {
      downloaderId,
      isAdmin,
      attachment: { id: 7, memberId: String(AUTHOR) },
    });

  it('다운로드: 잔액 10 · 비용 20 → 거부, 부족분 10', async () => {
    const db = makeFakeDb({ ...cost, disableDownload: true }, { [ACTOR]: 10 });
    expect(await download(db, ACTOR)).toEqual({ allowed: false, shortfall: 10 });
    expect(db.rows).toHaveLength(0);
  });

  it('다운로드: 잔액 30 → 허용, 잔액 10. 이미 치른 첨부는 잔액이 모자라도 다시 받는다', async () => {
    const db = makeFakeDb({ ...cost, disableDownload: true }, { [ACTOR]: 30 });
    expect(await download(db, ACTOR)).toEqual({ allowed: true });
    expect(db.balance(ACTOR)).toBe(10);
    expect(await download(db, ACTOR)).toEqual({ allowed: true });
    expect(db.balance(ACTOR)).toBe(10);
  });

  it('제한이 꺼져 있으면 막지 않고 잔액까지만 깎는다', async () => {
    const db = makeFakeDb(cost, { [ACTOR]: 10 });
    expect(await download(db, ACTOR)).toEqual({ allowed: true });
    expect(db.balance(ACTOR)).toBe(0);
  });

  it('비회원은 잔액 0 으로 보고 거부하며, 관리자는 막지 않는다', async () => {
    const db = makeFakeDb({ ...cost, disableDownload: true }, { [ACTOR]: 0 });
    expect(await download(db, null)).toEqual({ allowed: false, shortfall: 20 });
    expect(await download(db, ACTOR, true)).toEqual({ allowed: true });
  });

  it('읽기: 잔액 10 은 거부(부족분 10), 잔액 30 은 허용 후 10', async () => {
    const poor = makeFakeDb({ ...cost, disableReadDocument: true }, { [ACTOR]: 10 });
    expect(await read(poor, ago(0))).toEqual({ allowed: false, shortfall: 10 });
    const rich = makeFakeDb({ ...cost, disableReadDocument: true }, { [ACTOR]: 30 });
    expect(await read(rich, ago(0))).toEqual({ allowed: true });
    expect(rich.balance(ACTOR)).toBe(10);
  });
});

describe('onMemberSignedUp', () => {
  it('가입 보너스를 SIGNUP 행으로 지급하고 0 이면 아무것도 하지 않는다', async () => {
    const create = vi.fn().mockResolvedValue({ id: 1 });
    const prisma = {
      point: { create, findFirst: vi.fn().mockResolvedValue(null) },
      user: {
        findUnique: vi.fn().mockResolvedValue({ id: 10, pointBalance: 0 }),
        update: vi.fn().mockResolvedValue({ pointBalance: 100 }),
      },
    } as never;
    await pointHooks.onMemberSignedUp(prisma, { memberId: 10, signupBonus: 0 });
    expect(create).not.toHaveBeenCalled();
    await pointHooks.onMemberSignedUp(prisma, { memberId: 10, signupBonus: 100 });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ memberId: 10, amount: 100, sourceType: 'SIGNUP', sourceId: 10 }),
    });
  });
});
