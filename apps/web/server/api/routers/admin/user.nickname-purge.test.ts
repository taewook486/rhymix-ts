/**
 * admin.user.nicknameLog.purge 테스트 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-009, AC-MEMB-009).
 *
 * 닉네임 변경 기록은 로그인 실패 집계와 무관하므로 최소 1일만 적용한다(design.md D4).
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

const mockDeleteMany = vi.fn();
const mockSiteSettingFindFirst = vi.fn();
const mockAdminLogCreate = vi.fn();

const mockPrisma = {
  nicknameChangeLog: { deleteMany: (...a: unknown[]) => mockDeleteMany(...a) },
  siteSetting: { findFirst: (...a: unknown[]) => mockSiteSettingFindFirst(...a) },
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
  const { adminUserRouter } = await import('./user');
  const { createCallerFactory } = await import('../../trpc');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createCallerFactory(adminUserRouter)(ctx as any);
}

describe('admin.user.nicknameLog.purge (REQ-MEMB-009, AC-MEMB-009)', () => {
  const NOW = new Date('2026-12-12T12:00:00Z');

  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminLogCreate.mockResolvedValue({ id: BigInt(1) });
    mockSiteSettingFindFirst.mockResolvedValue(null);
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('경계: 기준 시각은 지금 − N×24시간이고 changedAt 이 그보다 이른 행만 지운다(lt)', async () => {
    mockDeleteMany.mockResolvedValue({ count: 5 });
    const caller = await makeCaller(adminCtx);

    const res = await caller.nicknameLog.purge({ days: 30 });

    const where = mockDeleteMany.mock.calls[0]![0].where;
    expect(Object.keys(where.changedAt)).toEqual(['lt']);
    expect((where.changedAt as { lt: Date }).lt.getTime()).toBe(NOW.getTime() - 30 * 24 * 60 * 60 * 1000);
    expect(res.deleted).toBe(5);
  });

  it('0일은 거부되고 삭제하지 않는다', async () => {
    const caller = await makeCaller(adminCtx);
    await expect(caller.nicknameLog.purge({ days: 0 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockDeleteMany).not.toHaveBeenCalled();
  });

  it('1일은 수락된다(시간창과 무관한 최소 1일)', async () => {
    mockDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);
    await expect(caller.nicknameLog.purge({ days: 1 })).resolves.toMatchObject({ deleted: 0 });
  });

  it('상한(36500일)을 넘는 일수는 거부하고 삭제하지 않는다. 36500일은 수락한다', async () => {
    mockDeleteMany.mockResolvedValue({ count: 0 });
    const caller = await makeCaller(adminCtx);

    await expect(caller.nicknameLog.purge({ days: 36501 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    await expect(caller.nicknameLog.purge({ days: 1e300 })).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockDeleteMany).not.toHaveBeenCalled();

    await expect(caller.nicknameLog.purge({ days: 36500 })).resolves.toMatchObject({ deleted: 0 });
  });

  it('비관리자는 거부되고 삭제하지 않는다', async () => {
    const caller = await makeCaller(nonAdminCtx);
    await expect(caller.nicknameLog.purge({ days: 30 })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mockDeleteMany).not.toHaveBeenCalled();
  });

  it('성공한 삭제는 AdminLog 에 남는다', async () => {
    mockDeleteMany.mockResolvedValue({ count: 1 });
    const caller = await makeCaller(adminCtx);
    await caller.nicknameLog.purge({ days: 30 });
    expect(mockAdminLogCreate).toHaveBeenCalledTimes(1);
    expect(mockAdminLogCreate.mock.calls[0]![0].data).toMatchObject({
      actorId: 1,
      action: 'nicknameLog.purge',
    });
  });
});
