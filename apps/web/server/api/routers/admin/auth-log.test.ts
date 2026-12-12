/**
 * admin.authLog 라우터 테스트 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-008·009, AC-MEMB-008·009).
 *
 * list : 필터·검색·정렬·페이지·회원 매칭 (AC-MEMB-008)
 * purge: 기간 삭제 경계 2 + 최소 일수 2 (AC-MEMB-009)
 */
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';

vi.mock('next-auth', () => ({
  default: () => ({ auth: vi.fn() }),
}));

vi.mock('@/lib/auth/config', () => ({
  authConfig: { providers: [] },
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {},
}));

const mockAttemptFindMany = vi.fn();
const mockAttemptCount = vi.fn();
const mockAttemptDeleteMany = vi.fn();
const mockUserFindMany = vi.fn();
const mockSiteFindFirst = vi.fn();
const mockSiteSettingFindFirst = vi.fn();
const mockSiteSettingFindUnique = vi.fn();
const mockAdminLogCreate = vi.fn();

const mockPrisma = {
  loginAttempt: {
    findMany: (...a: unknown[]) => mockAttemptFindMany(...a),
    count: (...a: unknown[]) => mockAttemptCount(...a),
    deleteMany: (...a: unknown[]) => mockAttemptDeleteMany(...a),
  },
  user: { findMany: (...a: unknown[]) => mockUserFindMany(...a) },
  site: { findFirst: (...a: unknown[]) => mockSiteFindFirst(...a) },
  siteSetting: {
    findFirst: (...a: unknown[]) => mockSiteSettingFindFirst(...a),
    findUnique: (...a: unknown[]) => mockSiteSettingFindUnique(...a),
  },
  adminLog: { create: (...a: unknown[]) => mockAdminLogCreate(...a) },
};

const adminCtx = {
  session: { user: { id: 1, isAdmin: true, groups: [] } },
  prisma: mockPrisma,
  ip: '::1',
  userAgent: 'test',
};

const nonAdminCtx = {
  session: { user: { id: 2, isAdmin: false, groups: [] } },
  prisma: mockPrisma,
  ip: '::1',
  userAgent: 'test',
};

async function makeCaller(ctx: unknown) {
  const { adminAuthLogRouter } = await import('./auth-log');
  const { createCallerFactory } = await import('../../trpc');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createCallerFactory(adminAuthLogRouter)(ctx as any);
}

/** 로그인 실패 집계 시간창(분) 설정 행을 흉내 낸다. 값이 없으면 null(기본 10분). */
function setWindowMinutes(value: unknown) {
  mockSiteSettingFindUnique.mockResolvedValue(value === undefined ? null : { value });
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAdminLogCreate.mockResolvedValue({ id: BigInt(1) });
  mockSiteSettingFindFirst.mockResolvedValue(null); // 2FA·IP 제한 비활성
  mockSiteFindFirst.mockResolvedValue({ id: 1 });
  setWindowMinutes(undefined);
  mockAttemptFindMany.mockResolvedValue([]);
  mockAttemptCount.mockResolvedValue(0);
  mockUserFindMany.mockResolvedValue([]);
});

describe('admin.authLog.list (REQ-MEMB-008, AC-MEMB-008)', () => {
  it('최신순(createdAt desc, id desc)·기본 50건 페이지로 조회하고 { total, items, page, pageSize } 를 돌려준다', async () => {
    mockAttemptCount.mockResolvedValue(3);
    mockAttemptFindMany.mockResolvedValue([]);
    const caller = await makeCaller(adminCtx);

    const res = await caller.list({});

    expect(res).toMatchObject({ total: 3, items: [], page: 1, pageSize: 50 });
    const args = mockAttemptFindMany.mock.calls[0]![0];
    expect(args.orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
    expect(args.take).toBe(50);
    expect(args.skip).toBe(0);
  });

  it('결과 유형 필터는 where.result 로 내려가고, 실패 2건만 남는다', async () => {
    const rows = [
      { id: 3, ip: '::1', identifier: 'member1', result: 'INVALID_CREDENTIALS', createdAt: new Date('2026-12-01T00:02:00Z') },
      { id: 2, ip: '::1', identifier: 'member1', result: 'INVALID_CREDENTIALS', createdAt: new Date('2026-12-01T00:01:00Z') },
    ];
    mockAttemptCount.mockResolvedValue(2);
    mockAttemptFindMany.mockResolvedValue(rows);
    const caller = await makeCaller(adminCtx);

    const res = await caller.list({ result: 'INVALID_CREDENTIALS' });

    expect(mockAttemptFindMany.mock.calls[0]![0].where).toEqual({
      AND: [{ result: 'INVALID_CREDENTIALS' }],
    });
    expect(res.items.map((i) => i.id)).toEqual([3, 2]);
    expect(res.items.every((i) => i.result === 'INVALID_CREDENTIALS')).toBe(true);
  });

  it('페이지 2 는 skip = (page-1) × pageSize 로 내려간다', async () => {
    const caller = await makeCaller(adminCtx);
    await caller.list({ page: 3, pageSize: 20 });
    const args = mockAttemptFindMany.mock.calls[0]![0];
    expect(args.skip).toBe(40);
    expect(args.take).toBe(20);
  });

  it('닉네임으로 검색하면 그 회원의 아이디·이메일을 identifier 후보로 찾는다', async () => {
    mockUserFindMany.mockResolvedValueOnce([
      { userId: 'member1', emailAddress: 'm1@example.com' },
    ]);
    const caller = await makeCaller(adminCtx);

    await caller.list({ search: '멤버', searchField: 'nickName' });

    const userWhere = mockUserFindMany.mock.calls[0]![0].where;
    expect(userWhere).toEqual({ OR: [{ nickName: { contains: '멤버', mode: 'insensitive' } }] });
    const where = mockAttemptFindMany.mock.calls[0]![0].where;
    expect(where).toEqual({
      AND: [{ OR: [{ identifier: { in: ['member1', 'm1@example.com'] } }] }],
    });
  });

  it('IP 검색은 ip 부분 일치로만 내려가고 회원 조회를 하지 않는다', async () => {
    const caller = await makeCaller(adminCtx);
    await caller.list({ search: '192.168', searchField: 'ip' });

    expect(mockAttemptFindMany.mock.calls[0]![0].where).toEqual({
      AND: [{ OR: [{ ip: { contains: '192.168' } }] }],
    });
    expect(mockUserFindMany).not.toHaveBeenCalled();
  });

  it('회원 필드 검색에 일치하는 회원이 없으면 아무 행도 돌려주지 않는다(항상 거짓인 조건)', async () => {
    mockUserFindMany.mockResolvedValueOnce([]);
    const caller = await makeCaller(adminCtx);

    await caller.list({ search: 'nobody', searchField: 'userName' });

    // 실측(2026-12-12): Prisma 6 은 `AND: [{ OR: [] }]` 를 `WHERE 1=1`(전체)로 만든다.
    // 빈 OR 에 기대지 말고 `id in []`(= 항상 거짓)로 "결과 없음"을 명시한다.
    expect(mockAttemptFindMany.mock.calls[0]![0].where).toEqual({ AND: [{ id: { in: [] } }] });
  });

  const members = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ userId: `m${i}`, emailAddress: `m${i}@example.com` }));

  it('일치 회원이 상한(500)에 닿으면 truncated: true 이고, 회원 조회 순서는 id 로 고정한다', async () => {
    mockUserFindMany.mockResolvedValueOnce(members(500));
    const caller = await makeCaller(adminCtx);

    const res = await caller.list({ search: 'm', searchField: 'userName' });

    expect(mockUserFindMany.mock.calls[0]![0]).toMatchObject({ orderBy: { id: 'asc' }, take: 500 });
    expect(res.truncated).toBe(true);
  });

  it('일치 회원이 상한보다 적으면 truncated: false 다', async () => {
    mockUserFindMany.mockResolvedValueOnce(members(499));
    const caller = await makeCaller(adminCtx);

    const res = await caller.list({ search: 'm', searchField: 'userName' });

    expect(res.truncated).toBe(false);
  });

  it('회원을 조회하지 않는 검색(IP)은 truncated: false 다', async () => {
    const caller = await makeCaller(adminCtx);
    await expect(caller.list({ search: '10.', searchField: 'ip' })).resolves.toMatchObject({ truncated: false });
  });

  it('각 행에 일치 회원(아이디 또는 이메일 기준)을 붙이고, 없으면 null 이다', async () => {
    mockAttemptFindMany.mockResolvedValue([
      { id: 3, ip: '::1', identifier: 'member1', result: 'SUCCESS', createdAt: new Date() },
      { id: 2, ip: '::1', identifier: 'm1@example.com', result: 'INVALID_CREDENTIALS', createdAt: new Date() },
      { id: 1, ip: '::1', identifier: 'ghost', result: 'INVALID_CREDENTIALS', createdAt: new Date() },
    ]);
    mockUserFindMany.mockResolvedValueOnce([
      { id: 7, userId: 'member1', emailAddress: 'm1@example.com', nickName: '멤버원' },
    ]);
    const caller = await makeCaller(adminCtx);

    const res = await caller.list({});

    expect(res.items.map((i) => i.member)).toEqual([
      { id: 7, loginId: 'member1', nickName: '멤버원' },
      { id: 7, loginId: 'member1', nickName: '멤버원' },
      null,
    ]);
    // 매칭 조회는 이 페이지의 identifier 로만 한다
    expect(mockUserFindMany.mock.calls[0]![0].where).toEqual({
      OR: [
        { userId: { in: ['member1', 'm1@example.com', 'ghost'] } },
        { emailAddress: { in: ['member1', 'm1@example.com', 'ghost'] } },
      ],
    });
  });

  it('응답에 minPurgeDays 를 담는다(시간창 10분 → 1일, 2880분 → 2일)', async () => {
    const caller = await makeCaller(adminCtx);
    expect((await caller.list({})).minPurgeDays).toBe(1);

    setWindowMinutes(2880);
    expect((await caller.list({})).minPurgeDays).toBe(2);
  });

  it('비관리자는 거부된다', async () => {
    const caller = await makeCaller(nonAdminCtx);
    await expect(caller.list({})).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mockAttemptFindMany).not.toHaveBeenCalled();
  });
});

describe('admin.authLog.purge (REQ-MEMB-009, AC-MEMB-009)', () => {
  const NOW = new Date('2026-12-12T12:00:00Z');

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('경계: 기준 시각은 지금 − 30일(24시간 단위)이고 그보다 이른 행만 지운다(lt)', async () => {
    mockAttemptDeleteMany.mockResolvedValue({ count: 4 });
    const caller = await makeCaller(adminCtx);

    const res = await caller.purge({ days: 30 });

    const where = mockAttemptDeleteMany.mock.calls[0]![0].where;
    const cutoff = (where.createdAt as { lt: Date }).lt;
    expect(cutoff.getTime()).toBe(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
    expect(Object.keys(where.createdAt)).toEqual(['lt']);
    expect(res.deleted).toBe(4);
  });

  it('경계: 30일 1분 경과 행은 기준 시각보다 이르고, 29일 23시간 59분 경과 행은 이르지 않다', async () => {
    mockAttemptDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);
    await caller.purge({ days: 30 });
    const cutoff = (mockAttemptDeleteMany.mock.calls[0]![0].where.createdAt as { lt: Date }).lt.getTime();

    const minute = 60 * 1000;
    const day = 24 * 60 * minute;
    const olderRow = NOW.getTime() - (30 * day + minute);
    const newerRow = NOW.getTime() - (30 * day - minute);
    expect(olderRow < cutoff).toBe(true);
    expect(newerRow < cutoff).toBe(false);
  });

  it('최소 일수: 0일 입력은 거부되고 삭제하지 않는다', async () => {
    const caller = await makeCaller(adminCtx);
    await expect(caller.purge({ days: 0 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockAttemptDeleteMany).not.toHaveBeenCalled();
  });

  it('최소 일수: 시간창 2880분(2일)이면 1일은 거부, 2일은 수락된다', async () => {
    setWindowMinutes(2880);
    mockAttemptDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);

    await expect(caller.purge({ days: 1 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockAttemptDeleteMany).not.toHaveBeenCalled();

    await expect(caller.purge({ days: 2 })).resolves.toMatchObject({ deleted: 0, minDays: 2 });
    expect(mockAttemptDeleteMany).toHaveBeenCalledTimes(1);
  });

  it('시간창 설정이 양의 정수가 아니면 기본 10분(최소 1일)을 쓴다', async () => {
    setWindowMinutes('abc');
    mockAttemptDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);
    await expect(caller.purge({ days: 1 })).resolves.toMatchObject({ minDays: 1 });
  });

  it('비관리자는 거부되고 삭제하지 않는다', async () => {
    const caller = await makeCaller(nonAdminCtx);
    await expect(caller.purge({ days: 30 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mockAttemptDeleteMany).not.toHaveBeenCalled();
  });

  it('상한(36500일)을 넘는 일수는 거부하고 삭제하지 않는다. 36500일은 수락한다', async () => {
    mockAttemptDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);

    await expect(caller.purge({ days: 36501 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(caller.purge({ days: 1e300 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockAttemptDeleteMany).not.toHaveBeenCalled();

    await expect(caller.purge({ days: 36500 })).resolves.toMatchObject({ deleted: 0 });
  });

  it('성공한 삭제는 AdminLog 에 남는다(auditLogger 미들웨어)', async () => {
    mockAttemptDeleteMany.mockResolvedValue({ count: 2 });
    const caller = await makeCaller(adminCtx);
    await caller.purge({ days: 30 });
    expect(mockAdminLogCreate).toHaveBeenCalledTimes(1);
    expect(mockAdminLogCreate.mock.calls[0]![0].data).toMatchObject({ actorId: 1, action: 'purge' });
  });
});
