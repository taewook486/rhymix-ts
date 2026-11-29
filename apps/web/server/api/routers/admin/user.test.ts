/**
 * Specification tests for admin.user tRPC router — SPEC-ADMIN-001 Slice E-5.
 *
 * E-5-1: admin.user.list → { users, total } 반환.
 * E-5-2: admin.user.list q 검색 → 매칭 행만.
 * E-5-3: admin.user.list status 필터.
 * E-5-4: admin.user.update SUSPENDED → changeUserStatus 호출 증거.
 * E-5-5: admin.user.bulk suspend → 각 id changeUserStatus 호출.
 * E-5-6: admin.user.deniedList.add → DeniedIdentifier 생성.
 * E-5-7: admin.user.deniedList.remove → DeniedIdentifier 삭제.
 * E-5-8: 비관리자 → FORBIDDEN (protectedAdminProcedure).
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('next-auth', () => ({
  default: () => ({ auth: vi.fn() }),
}));

vi.mock('@/lib/auth/config', () => ({
  authConfig: { providers: [] },
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {},
}));

// ---------------------------------------------------------------------------
// @rhymix-ts/auth mock — changeUserStatus / softDeleteUser
// validateNickname is kept as the REAL implementation (pure function, no I/O) —
// SPEC-MEMBER-ADMIN-001 REQ-MADM-023 shares it with packages/auth/src/signup.ts,
// so mocking it here would defeat the point of testing the shared policy.
// ---------------------------------------------------------------------------

const mockChangeUserStatus = vi.fn();
const mockSoftDeleteUser = vi.fn();

vi.mock('@rhymix-ts/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rhymix-ts/auth')>();
  return {
    validateNickname: actual.validateNickname,
    hashPassword: actual.hashPassword,
    changeUserStatus: (...args: unknown[]) => mockChangeUserStatus(...args),
    softDeleteUser: (...args: unknown[]) => mockSoftDeleteUser(...args),
  };
});

// ---------------------------------------------------------------------------
// Prisma mock
// ---------------------------------------------------------------------------

const mockUserFindMany = vi.fn();
const mockUserCount = vi.fn();
const mockUserFindUnique = vi.fn();
const mockUserUpdate = vi.fn();
const mockDeniedIdentifierCreate = vi.fn();
const mockDeniedIdentifierDelete = vi.fn();
const mockDeniedIdentifierFindMany = vi.fn();
const mockDeniedIdentifierFindFirst = vi.fn();
const mockManagedEmailHostCreate = vi.fn();
const mockManagedEmailHostDelete = vi.fn();
const mockManagedEmailHostFindMany = vi.fn();
const mockManagedEmailHostFindFirst = vi.fn();
const mockAdminLogCreate = vi.fn();
const mockMemberGroupMemberFindMany = vi.fn();
const mockNicknameChangeLogCreate = vi.fn();
const mockNicknameChangeLogFindMany = vi.fn();
const mockNicknameChangeLogCount = vi.fn();
const mockUserTransaction = vi.fn().mockImplementation(async (fn: (tx: unknown) => unknown) =>
  fn({
    user: {
      update: (...args: unknown[]) => mockUserUpdate(...args),
    },
    nicknameChangeLog: {
      create: (...args: unknown[]) => mockNicknameChangeLogCreate(...args),
    },
  }),
);
const mockSiteSettingFindFirst = vi.fn();
const mockSiteSettingFindUnique = vi.fn();
const mockSiteFindFirst = vi.fn();

const mockPrisma = {
  site: {
    findFirst: (...args: unknown[]) => mockSiteFindFirst(...args),
  },
  siteSetting: {
    findFirst: (...args: unknown[]) => mockSiteSettingFindFirst(...args),
    findUnique: (...args: unknown[]) => mockSiteSettingFindUnique(...args),
  },
  user: {
    findMany: (...args: unknown[]) => mockUserFindMany(...args),
    count: (...args: unknown[]) => mockUserCount(...args),
    findUnique: (...args: unknown[]) => mockUserFindUnique(...args),
    update: (...args: unknown[]) => mockUserUpdate(...args),
  },
  deniedIdentifier: {
    create: (...args: unknown[]) => mockDeniedIdentifierCreate(...args),
    delete: (...args: unknown[]) => mockDeniedIdentifierDelete(...args),
    findMany: (...args: unknown[]) => mockDeniedIdentifierFindMany(...args),
    findFirst: (...args: unknown[]) => mockDeniedIdentifierFindFirst(...args),
  },
  managedEmailHost: {
    create: (...args: unknown[]) => mockManagedEmailHostCreate(...args),
    delete: (...args: unknown[]) => mockManagedEmailHostDelete(...args),
    findMany: (...args: unknown[]) => mockManagedEmailHostFindMany(...args),
    findFirst: (...args: unknown[]) => mockManagedEmailHostFindFirst(...args),
  },
  memberGroupMember: {
    findMany: (...args: unknown[]) => mockMemberGroupMemberFindMany(...args),
  },
  nicknameChangeLog: {
    create: (...args: unknown[]) => mockNicknameChangeLogCreate(...args),
    findMany: (...args: unknown[]) => mockNicknameChangeLogFindMany(...args),
    count: (...args: unknown[]) => mockNicknameChangeLogCount(...args),
  },
  adminLog: {
    create: (...args: unknown[]) => mockAdminLogCreate(...args),
  },
  $transaction: (...args: unknown[]) => mockUserTransaction(...args),
};

// ---------------------------------------------------------------------------
// Context fixtures
// ---------------------------------------------------------------------------

const adminCtx = {
  session: { user: { id: 1, isAdmin: true, groups: [] } },
  prisma: mockPrisma,
  ip: '::1',
  userAgent: 'test',
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('admin.user tRPC router (Slice E-5)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAdminLogCreate.mockResolvedValue({ id: BigInt(1) });
    mockSiteSettingFindFirst.mockResolvedValue(null); // 2FA 비활성화 기본값
    mockSiteFindFirst.mockResolvedValue({ id: 1 });
    mockSiteSettingFindUnique.mockResolvedValue(null); // 기본값: 닉네임 설정 미저장(모두 기본값 적용)
    // actor 조회 기본값
    mockUserFindUnique.mockResolvedValue({ id: 1, isAdmin: true, status: 'APPROVED' });
    mockMemberGroupMemberFindMany.mockResolvedValue([]);
  });

  it('E-5-1: admin.user.list → { users, total } 반환 (US-7)', async () => {
    const users = [
      { id: 2, userId: 'user1', nickName: '닉네임1', emailAddress: 'u1@test.com',
        status: 'APPROVED', isAdmin: false, lastLoginAt: null, createdAt: new Date() },
    ];
    mockUserFindMany.mockResolvedValue(users);
    mockUserCount.mockResolvedValue(1);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.list({ page: 1, pageSize: 50 });

    expect(result).toMatchObject({ total: 1 });
    expect(result.users).toHaveLength(1);
    expect(result.users[0]).toMatchObject({ userId: 'user1' });
    // 이 파일의 첫 테스트로서 ./user + @rhymix-ts/auth 의존성 트리를 최초로
    // dynamic import한다 — WSL2 D: 드라이브 콜드 트랜스파일 비용이 실측
    // ~14초로, 전역 testTimeout(15000ms)을 근소하게 초과해 flaky하게 실패했다.
    // 실제 요청 로직(caller.list)은 60ms 미만이므로 로직 문제가 아니다.
  }, 30000);

  it('E-5-2: admin.user.list searchTarget/searchQuery → 지정 필드 검색 (US-7)', async () => {
    mockUserFindMany.mockResolvedValue([]);
    mockUserCount.mockResolvedValue(0);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    // userId 필드에서만 검색 (SPEC-MEMBER-PARITY-001 REQ-MPAR-012~015)
    await caller.list({ searchTarget: 'userId', searchQuery: 'searchterm', page: 1, pageSize: 50 });

    expect(mockUserFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: expect.objectContaining({ contains: 'searchterm', mode: 'insensitive' }),
        }),
      }),
    );
  });

  it('MPAR-LASTLOGIN-001: searchTarget=lastLoginAt + 날짜 검색어 → contains 대신 gte/lt 하루 범위 필터 (SPEC-MEMBER-PARITY-001)', async () => {
    // lastLoginAt은 DateTime? 컬럼 — Prisma DateTime 필터는 contains를 지원하지
    // 않아(PrismaClientValidationError) 문자열 필드와 동일한 contains 적용 시
    // admin.user.list가 500으로 크래시한다. 날짜 파싱 후 UTC 하루 범위로
    // 변환되어야 한다.
    mockUserFindMany.mockResolvedValue([]);
    mockUserCount.mockResolvedValue(0);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.list({
      searchTarget: 'lastLoginAt',
      searchQuery: '2026-08-08',
      page: 1,
      pageSize: 50,
    });

    expect(mockUserFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          lastLoginAt: {
            gte: new Date('2026-08-08T00:00:00.000Z'),
            lt: new Date('2026-08-09T00:00:00.000Z'),
          },
        }),
      }),
    );
    // count 쿼리에도 동일한 where가 전달되어야 한다.
    expect(mockUserCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          lastLoginAt: {
            gte: new Date('2026-08-08T00:00:00.000Z'),
            lt: new Date('2026-08-09T00:00:00.000Z'),
          },
        }),
      }),
    );
  });

  it('MPAR-LASTLOGIN-002: searchTarget=lastLoginAt + 비날짜 검색어 → 크래시 없이 빈 결과 반환, prisma 미호출 (SPEC-MEMBER-PARITY-001)', async () => {
    // 선택한 동작: 날짜로 파싱할 수 없는 입력은 어떤 lastLoginAt과도 매칭될 수
    // 없으므로 빈 결과를 반환한다(쿼리 자체를 생략).
    mockUserFindMany.mockResolvedValue([]);
    mockUserCount.mockResolvedValue(0);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.list({
      searchTarget: 'lastLoginAt',
      searchQuery: '홍길동',
      page: 1,
      pageSize: 50,
    });

    expect(result).toEqual({ users: [], total: 0 });
    expect(mockUserFindMany).not.toHaveBeenCalled();
    expect(mockUserCount).not.toHaveBeenCalled();
  });

  it('E-5-3: admin.user.list status 필터 (US-7)', async () => {
    mockUserFindMany.mockResolvedValue([]);
    mockUserCount.mockResolvedValue(0);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.list({ status: 'SUSPENDED', page: 1, pageSize: 50 });

    expect(mockUserFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'SUSPENDED' }),
      }),
    );
  });

  it('E-5-4: admin.user.update SUSPENDED → changeUserStatus 위임 증거 (US-7)', async () => {
    mockChangeUserStatus.mockResolvedValue({
      ok: true, targetUserId: 2, previousStatus: 'APPROVED', newStatus: 'SUSPENDED',
    });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.update({ userId: 2, status: 'SUSPENDED' });

    expect(mockChangeUserStatus).toHaveBeenCalledOnce();
    expect(mockChangeUserStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        targetUserId: 2,
        newStatus: 'SUSPENDED',
        actorId: 1,
      }),
      expect.objectContaining({ prisma: mockPrisma }),
    );
    expect(result).toMatchObject({ ok: true, targetUserId: 2 });
  });

  it('E-5-5: admin.user.bulk suspend → 각 id changeUserStatus 호출 (US-7)', async () => {
    mockChangeUserStatus.mockResolvedValue({ ok: true });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.bulk({ ids: [2, 3, 4], action: 'suspend' });

    expect(mockChangeUserStatus).toHaveBeenCalledTimes(3);
    expect(result).toMatchObject({ processed: 3 });
  });

  it('E-5-6: admin.user.deniedList.add → DeniedIdentifier 생성 (US-7)', async () => {
    const created = { id: 10, kind: 'USER_ID', pattern: 'baduser' };
    mockDeniedIdentifierCreate.mockResolvedValue(created);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.deniedList.add({ type: 'USER_ID', pattern: 'baduser' });

    expect(mockDeniedIdentifierCreate).toHaveBeenCalledOnce();
    expect(mockDeniedIdentifierCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ kind: 'USER_ID', pattern: 'baduser' }),
      }),
    );
    expect(result).toMatchObject({ kind: 'USER_ID' });
  });

  it('AC-B2: admin.user.deniedList.add → 중복 (kind, pattern) 등록 시 위반 필드+기존값을 명시한 BAD_REQUEST (REQ-MADM-006)', async () => {
    const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    mockDeniedIdentifierCreate.mockRejectedValue(p2002);
    mockDeniedIdentifierFindFirst.mockResolvedValue({
      id: 5,
      kind: 'NICK_NAME',
      pattern: 'badword',
    });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.deniedList.add({ type: 'NICK_NAME', pattern: 'badword' }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: expect.stringContaining('NICK_NAME'),
    });

    // 위반 필드(kind, pattern) + 기존 등록값이 메시지에 노출되어야 한다.
    try {
      await caller.deniedList.add({ type: 'NICK_NAME', pattern: 'badword' });
    } catch (err) {
      const message = (err as { message: string }).message;
      expect(message).toContain('NICK_NAME');
      expect(message).toContain('badword');
    }
  });

  it('E-5-7: admin.user.deniedList.remove → DeniedIdentifier 삭제 (US-7)', async () => {
    const deleted = { id: 10, kind: 'USER_ID', pattern: 'baduser' };
    mockDeniedIdentifierDelete.mockResolvedValue(deleted);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.deniedList.remove({ id: 10 });

    expect(mockDeniedIdentifierDelete).toHaveBeenCalledOnce();
    expect(mockDeniedIdentifierDelete).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 10 } }),
    );
  });

  // ==========================================================================
  // 닉네임 변경 (REQ-ADMIN2-056, REQ-ADMIN2-057)
  // ==========================================================================

  // SPEC-LEGACY-PARITY-002 M2 (moai3 검토 D): admin.user.get 이 User 전체 행(비밀값 포함)을 돌려주던 결함
  it('GET-SELECT: get → 필요한 열만 select 하고 비밀값(passwordHash·2FA)은 select 에 없다', async () => {
    mockUserFindUnique.mockResolvedValue({ id: 2, userId: 'member1' });
    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.get({ userId: 2 });

    const arg = mockUserFindUnique.mock.calls.find(
      (c) => (c[0] as { where?: { id?: number } })?.where?.id === 2,
    )![0] as { select?: Record<string, unknown> };
    expect(arg.select).toBeDefined();
    for (const secret of [
      'passwordHash',
      'passwordVersion',
      'passwordAlgo',
      'twoFactorSecret',
      'twoFactorBackupCodes',
      'twoFactorEnabled',
      'twoFactorConfirmedAt',
      'sessionsRevokedAt',
      'extraVars',
      'adminMemo',
      'restrictionReason',
      'denyReason',
    ]) {
      expect(arg.select, `${secret} 는 select 에 없어야 한다`).not.toHaveProperty(secret);
    }
    expect(arg.select).toMatchObject({ id: true, userId: true, emailAddress: true, nickName: true, status: true, isAdmin: true });
  });

  it('NICKNAME-001: updateNickname → updates nickName and appends NicknameChangeLog row in a transaction', async () => {
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });
    mockUserUpdate.mockResolvedValue({ id: 2, nickName: '새닉네임' });
    mockNicknameChangeLogCreate.mockResolvedValue({ id: 1 });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.updateNickname({ userId: 2, newNickName: '새닉네임' });

    expect(result).toEqual({ id: 2, nickName: '새닉네임' });
    expect(mockUserUpdate).toHaveBeenCalledWith({
      where: { id: 2 },
      data: { nickName: '새닉네임' },
      select: { id: true, nickName: true },
    });
    expect(mockNicknameChangeLogCreate).toHaveBeenCalledWith({
      data: {
        userId: 2,
        oldNickName: '이전닉네임',
        newNickName: '새닉네임',
        changedByAdminId: 1,
      },
    });
  });

  it('NICKNAME-002: updateNickname → throws NOT_FOUND when target user does not exist', async () => {
    mockUserFindUnique.mockResolvedValue(null);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.updateNickname({ userId: 999, newNickName: '새닉네임' }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(mockNicknameChangeLogCreate).not.toHaveBeenCalled();
  });

  it('NICKNAME-003: updateNickname → no-op (no log entry) when newNickName equals current nickName', async () => {
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '동일닉네임' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.updateNickname({ userId: 2, newNickName: '동일닉네임' });

    expect(result).toEqual({ id: 2, nickName: '동일닉네임' });
    expect(mockUserUpdate).not.toHaveBeenCalled();
    expect(mockNicknameChangeLogCreate).not.toHaveBeenCalled();
  });

  it('NICKNAME-004: updateNickname → throws BAD_REQUEST on unique constraint violation (P2002)', async () => {
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });
    mockUserUpdate.mockRejectedValue({ code: 'P2002' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.updateNickname({ userId: 2, newNickName: '중복닉네임' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('NICKNAME-006 (REQ-MADM-021): updateNickname → FORBIDDEN when member.nickname.changeAllowed=false, no writes', async () => {
    mockSiteSettingFindUnique.mockImplementation(async ({ where }: any) => {
      if (where.siteId_key.key === 'member.nickname.changeAllowed') return { value: false };
      return null;
    });
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.updateNickname({ userId: 2, newNickName: '새닉네임' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(mockUserUpdate).not.toHaveBeenCalled();
    expect(mockNicknameChangeLogCreate).not.toHaveBeenCalled();
  });

  it('NICKNAME-007 (REQ-MADM-022): updateNickname → member.nickname.saveChangeLog=false skips NicknameChangeLog row, still updates nickName', async () => {
    mockSiteSettingFindUnique.mockImplementation(async ({ where }: any) => {
      if (where.siteId_key.key === 'member.nickname.saveChangeLog') return { value: false };
      return null;
    });
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });
    mockUserUpdate.mockResolvedValue({ id: 2, nickName: '새닉네임' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.updateNickname({ userId: 2, newNickName: '새닉네임' });

    expect(result).toEqual({ id: 2, nickName: '새닉네임' });
    expect(mockUserUpdate).toHaveBeenCalledOnce();
    expect(mockNicknameChangeLogCreate).not.toHaveBeenCalled();
  });

  it('NICKNAME-008 (REQ-MADM-023): updateNickname → rejects a special-char nickname when policy disallows (default)', async () => {
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.updateNickname({ userId: 2, newNickName: '새닉네임!' }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  it('NICKNAME-009 (REQ-MADM-023): updateNickname → accepts a special-char nickname when policy explicitly allows it', async () => {
    mockSiteSettingFindUnique.mockImplementation(async ({ where }: any) => {
      if (where.siteId_key.key === 'member.nickname.allowSpecialChars') return { value: true };
      if (where.siteId_key.key === 'member.nickname.allowedSpecialChars') return { value: '!' };
      return null;
    });
    mockUserFindUnique.mockResolvedValue({ id: 2, nickName: '이전닉네임' });
    mockUserUpdate.mockResolvedValue({ id: 2, nickName: '새닉네임!' });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.updateNickname({ userId: 2, newNickName: '새닉네임!' });

    expect(result).toEqual({ id: 2, nickName: '새닉네임!' });
  });

  it('NICKNAME-005: nicknameLog.list → returns paginated { total, items, page, pageSize }', async () => {
    mockNicknameChangeLogCount.mockResolvedValue(1);
    mockNicknameChangeLogFindMany.mockResolvedValue([
      {
        id: 1,
        userId: 2,
        oldNickName: '이전닉네임',
        newNickName: '새닉네임',
        changedByAdminId: 1,
        changedAt: new Date('2026-06-20T00:00:00Z'),
        user: { id: 2, userId: 'user1', nickName: '새닉네임' },
      },
    ]);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.nicknameLog.list({ page: 1, pageSize: 50 });

    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(50);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({ oldNickName: '이전닉네임', newNickName: '새닉네임' });
  });

  it('NICKNAME-006: nicknameLog.list → filters by userId when provided', async () => {
    mockNicknameChangeLogCount.mockResolvedValue(0);
    mockNicknameChangeLogFindMany.mockResolvedValue([]);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.nicknameLog.list({ userId: 2, page: 1, pageSize: 50 });

    expect(mockNicknameChangeLogFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 2 } }),
    );
  });

  // ==========================================================================
  // 이메일 호스트 관리 (SPEC-MEMBER-ADMIN-001 Slice E, REQ-MADM-028~035)
  // ==========================================================================

  it('AC-E1: admin.user.emailHost.add → ManagedEmailHost 생성 (REQ-MADM-028~031)', async () => {
    const created = { id: 10, siteId: null, host: 'example.com', policy: 'DENY' };
    mockManagedEmailHostCreate.mockResolvedValue(created);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.emailHost.add({ host: 'example.com', policy: 'DENY' });

    expect(mockManagedEmailHostCreate).toHaveBeenCalledOnce();
    expect(mockManagedEmailHostCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ host: 'example.com', policy: 'DENY' }),
      }),
    );
    expect(result).toMatchObject({ host: 'example.com', policy: 'DENY' });
  });

  it('AC-E1: admin.user.emailHost.remove → ManagedEmailHost 삭제 (REQ-MADM-028~031)', async () => {
    const deleted = { id: 10, siteId: null, host: 'example.com', policy: 'DENY' };
    mockManagedEmailHostDelete.mockResolvedValue(deleted);

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await caller.emailHost.remove({ id: 10 });

    expect(mockManagedEmailHostDelete).toHaveBeenCalledOnce();
    expect(mockManagedEmailHostDelete).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 10 } }),
    );
  });

  it('AC-E1: admin.user.emailHost.list → 정책 필터링 목록 반환 (REQ-MADM-029)', async () => {
    const hosts = [
      { id: 1, siteId: null, host: 'example.com', policy: 'DENY' },
      { id: 2, siteId: null, host: 'trusted.com', policy: 'ALLOW' },
    ];
    mockManagedEmailHostFindMany.mockImplementation(
      async (args?: { where?: { policy?: string } }) =>
        args?.where?.policy
          ? hosts.filter((h) => h.policy === args.where?.policy)
          : hosts,
    );

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    const result = await caller.emailHost.list({ policy: 'DENY' });

    expect(mockManagedEmailHostFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ policy: 'DENY' }),
        orderBy: { id: 'desc' },
      }),
    );
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ host: 'example.com', policy: 'DENY' });
  });

  it('AC-E1: admin.user.emailHost.add → 중복 (siteId, host, policy) 등록 시 P2002 에러 (REQ-MADM-031)', async () => {
    const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    mockManagedEmailHostCreate.mockRejectedValue(p2002);
    mockManagedEmailHostFindFirst.mockResolvedValue({
      id: 5,
      siteId: null,
      host: 'example.com',
      policy: 'DENY',
    });

    const { adminUserRouter } = await import('./user');
    const { createCallerFactory } = await import('../../trpc');
    const createCaller = createCallerFactory(adminUserRouter);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const caller = createCaller(adminCtx as any);

    await expect(
      caller.emailHost.add({ host: 'example.com', policy: 'DENY' }),
    ).rejects.toMatchObject({
      code: 'BAD_REQUEST',
      message: expect.stringContaining('example.com'),
    });

    // 위반 필드(host, policy) + 기존 등록값이 메시지에 노출되어야 한다.
    try {
      await caller.emailHost.add({ host: 'example.com', policy: 'DENY' });
    } catch (err) {
      const message = (err as { message: string }).message;
      expect(message).toContain('example.com');
      expect(message).toContain('DENY');
    }
  });
});
