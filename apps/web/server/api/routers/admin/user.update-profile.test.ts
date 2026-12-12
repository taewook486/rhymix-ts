/**
 * admin.user.updateProfile — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-002~006, AC-MEMB-002~006).
 *
 * 회원 상세 화면의 "한 번에 저장" 경로. 핵심 불변식:
 *  - 검증 실패(중복·닉네임 정책·변경 금지)는 전체 거부, 저장된 값은 하나도 바뀌지 않는다 (REQ-MEMB-003)
 *  - 상태·관리자 여부는 changeUserStatus / toggleAdminRole 만 거쳐 바꾼다 (REQ-MEMB-006)
 *  - 새 비밀번호는 해시로만 저장하고 모든 세션을 무효화한다. 평문은 어디에도 남지 않는다 (REQ-MEMB-004)
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next-auth', () => ({ default: () => ({ auth: vi.fn() }) }));
vi.mock('@/lib/auth/config', () => ({ authConfig: { providers: [] } }));
vi.mock('@/lib/db/prisma', () => ({ prisma: {} }));

const mockChangeUserStatus = vi.fn();
const mockToggleAdminRole = vi.fn();
const mockRevokeAllSessions = vi.fn();

// validateNickname·hashPassword 는 실제 구현을 쓴다(순수 함수 / 해시 형식 단언에 필요).
vi.mock('@rhymix-ts/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@rhymix-ts/auth')>();
  return {
    validateNickname: actual.validateNickname,
    hashPassword: actual.hashPassword,
    validatePasswordPolicy: actual.validatePasswordPolicy,
    COMMON_PASSWORDS: actual.COMMON_PASSWORDS,
    changeUserStatus: (...a: unknown[]) => mockChangeUserStatus(...a),
    softDeleteUser: vi.fn(),
    toggleAdminRole: (...a: unknown[]) => mockToggleAdminRole(...a),
    revokeAllSessions: (...a: unknown[]) => mockRevokeAllSessions(...a),
  };
});

// ---------------------------------------------------------------------------
// Prisma mock
// ---------------------------------------------------------------------------

const mockUserFindUnique = vi.fn();
const mockUserFindFirst = vi.fn();
const mockUserUpdate = vi.fn();
const mockMemberGroupFindMany = vi.fn();
const mockMemberGroupMemberFindMany = vi.fn();
const mockMemberGroupMemberDeleteMany = vi.fn();
const mockMemberGroupMemberCreateMany = vi.fn();
const mockNicknameLogCreate = vi.fn();
const mockAdminLogCreate = vi.fn();
const mockSiteSettingFindFirst = vi.fn();
const mockSiteSettingFindUnique = vi.fn();
const mockSiteFindFirst = vi.fn();

const txClient = {
  user: { update: (...a: unknown[]) => mockUserUpdate(...a) },
  nicknameChangeLog: { create: (...a: unknown[]) => mockNicknameLogCreate(...a) },
  memberGroupMember: {
    deleteMany: (...a: unknown[]) => mockMemberGroupMemberDeleteMany(...a),
    createMany: (...a: unknown[]) => mockMemberGroupMemberCreateMany(...a),
  },
};
const mockTransaction = vi.fn(async (fn: (tx: unknown) => unknown) => fn(txClient));

const mockPrisma = {
  site: { findFirst: (...a: unknown[]) => mockSiteFindFirst(...a) },
  siteSetting: {
    findFirst: (...a: unknown[]) => mockSiteSettingFindFirst(...a),
    findUnique: (...a: unknown[]) => mockSiteSettingFindUnique(...a),
  },
  user: {
    findUnique: (...a: unknown[]) => mockUserFindUnique(...a),
    findFirst: (...a: unknown[]) => mockUserFindFirst(...a),
    update: (...a: unknown[]) => mockUserUpdate(...a),
  },
  memberGroup: { findMany: (...a: unknown[]) => mockMemberGroupFindMany(...a) },
  memberGroupMember: { findMany: (...a: unknown[]) => mockMemberGroupMemberFindMany(...a) },
  adminLog: { create: (...a: unknown[]) => mockAdminLogCreate(...a) },
  $transaction: (...a: unknown[]) => mockTransaction(...(a as [(tx: unknown) => unknown])),
};

const adminCtx = {
  session: { user: { id: 1, isAdmin: true, groups: [] } },
  prisma: mockPrisma,
  ip: '::1',
  userAgent: 'test',
};

// 저장 전 대상 회원 (id 2)
const TARGET = {
  id: 2,
  userId: 'member1',
  emailAddress: 'member1@example.com',
  userName: '홍길동',
  nickName: '회원일',
  status: 'APPROVED',
  isAdmin: false,
  allowMessages: true,
  extraVars: { phone: '010-0000-0000' },
  restrictedUntil: null,
  restrictionReason: null,
  denyReason: null,
  adminMemo: null,
  groups: [{ groupId: 10 }],
};

/** 아무것도 바꾸지 않는 입력 — 각 테스트가 바꿀 필드만 덮어쓴다. */
const SAME = {
  userId: 2,
  loginId: 'member1',
  emailAddress: 'member1@example.com',
  userName: '홍길동',
  nickName: '회원일',
  status: 'APPROVED' as const,
  isAdmin: false,
  groupIds: [10],
  allowMessages: true,
  extraVars: { phone: '010-0000-0000' },
  restrictedUntil: null,
  restrictionReason: null,
  denyReason: null,
  adminMemo: null,
};

async function caller() {
  const { adminUserRouter } = await import('./user');
  const { createCallerFactory } = await import('../../trpc');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return createCallerFactory(adminUserRouter)(adminCtx as any);
}

/** 어떤 쓰기도 일어나지 않았음을 한 번에 단언한다. */
function expectNothingWritten() {
  expect(mockTransaction).not.toHaveBeenCalled();
  expect(mockUserUpdate).not.toHaveBeenCalled();
  expect(mockNicknameLogCreate).not.toHaveBeenCalled();
  expect(mockMemberGroupMemberDeleteMany).not.toHaveBeenCalled();
  expect(mockMemberGroupMemberCreateMany).not.toHaveBeenCalled();
  expect(mockChangeUserStatus).not.toHaveBeenCalled();
  expect(mockToggleAdminRole).not.toHaveBeenCalled();
  expect(mockRevokeAllSessions).not.toHaveBeenCalled();
}

function setSiteSettings(values: Record<string, unknown>) {
  mockSiteSettingFindUnique.mockImplementation(async (args: { where: { siteId_key: { key: string } } }) => {
    const key = args.where.siteId_key.key;
    return key in values ? { value: values[key] } : null;
  });
}

describe('admin.user.updateProfile (LGP-002 M2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTransaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(txClient));
    mockAdminLogCreate.mockResolvedValue({ id: BigInt(1) });
    mockSiteSettingFindFirst.mockResolvedValue(null); // 2FA 비활성
    mockSiteFindFirst.mockResolvedValue({ id: 1 });
    setSiteSettings({});
    mockUserFindUnique.mockResolvedValue(TARGET);
    mockUserFindFirst.mockResolvedValue(null); // 중복 없음
    mockUserUpdate.mockResolvedValue({ id: 2 });
    // 실제 조회처럼 where.id.in 에 든 그룹만 돌려준다(존재하지 않는 id 는 빠진다).
    mockMemberGroupFindMany.mockImplementation(async (args: { where: { id: { in: number[] } } }) =>
      [10, 11, 12].filter((id) => args.where.id.in.includes(id)).map((id) => ({ id })),
    );
    mockMemberGroupMemberFindMany.mockResolvedValue([]);
    mockChangeUserStatus.mockResolvedValue({ ok: true });
    mockToggleAdminRole.mockResolvedValue({ ok: true });
    mockRevokeAllSessions.mockResolvedValue({ revokedAt: new Date() });
    mockNicknameLogCreate.mockResolvedValue({ id: 1 });
  });

  // ---- AC-MEMB-002 ----------------------------------------------------------
  it('P-1 AC-002: 이메일·이름·닉네임·쪽지 수신·그룹·가입 추가 항목을 한 번에 저장한다', async () => {
    setSiteSettings({ 'member.joinform.fields': [{ key: 'phone', label: '전화', type: 'text', required: false, order: 5 }] });
    const c = await caller();

    const result = await c.updateProfile({
      ...SAME,
      emailAddress: 'new@example.com',
      userName: '새이름',
      nickName: '새닉네임',
      allowMessages: false,
      groupIds: [11, 12],
      extraVars: { phone: '010-1111-2222' },
    });

    expect(result).toMatchObject({ ok: true, id: 2 });
    expect(mockUserUpdate).toHaveBeenCalledTimes(1);
    expect(mockUserUpdate.mock.calls[0]![0]).toMatchObject({
      where: { id: 2 },
      data: {
        emailAddress: 'new@example.com',
        userName: '새이름',
        nickName: '새닉네임',
        allowMessages: false,
        extraVars: { phone: '010-1111-2222' },
      },
    });
    expect(mockMemberGroupMemberDeleteMany).toHaveBeenCalledWith({ where: { userId: 2 } });
    expect(mockMemberGroupMemberCreateMany).toHaveBeenCalledWith({
      data: [
        { groupId: 11, userId: 2 },
        { groupId: 12, userId: 2 },
      ],
    });
  });

  it('P-1b: 바꾸지 않은 필드는 쓰지 않는다 — 변경이 없으면 쓰기도 없다', async () => {
    const c = await caller();
    const result = await c.updateProfile({ ...SAME });
    expect(result).toMatchObject({ ok: true, id: 2 });
    expect(mockUserUpdate).not.toHaveBeenCalled();
    expect(mockMemberGroupMemberDeleteMany).not.toHaveBeenCalled();
    expect(mockChangeUserStatus).not.toHaveBeenCalled();
    expect(mockToggleAdminRole).not.toHaveBeenCalled();
  });

  it('P-1c: 가입 양식에 없는 추가 항목 키는 거부한다(전체 거부)', async () => {
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, userName: '새이름', extraVars: { evil: 'x' } });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(Object.keys(result.errors)).toContain('extraVars');
    expectNothingWritten();
  });

  // ---- AC-MEMB-003 : 5 케이스, 각 케이스 후 쓰기 0건 -------------------------
  it.each([
    ['loginId', { loginId: 'taken' }],
    ['emailAddress', { emailAddress: 'taken@example.com' }],
    ['nickName', { nickName: '중복닉' }],
  ] as const)('P-2 AC-003: 중복 %s → 전체 거부, 함께 바꾼 이름도 저장되지 않는다', async (field, patch) => {
    mockUserFindFirst.mockResolvedValue({ id: 99 }); // 어떤 중복 조회든 다른 회원이 있다
    const c = await caller();

    const result = await c.updateProfile({ ...SAME, ...patch, userName: '함께 바꾼 새 이름' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[field]).toBeTruthy();
    expectNothingWritten();
  });

  it('P-2d AC-003: 닉네임 정책 위반(특수문자) → 전체 거부', async () => {
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, nickName: '나쁜!!닉', userName: '함께 바꾼 새 이름' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.nickName).toBeTruthy();
    expectNothingWritten();
  });

  it('P-2e AC-003: 닉네임 변경 금지 상태에서 닉네임을 바꾸면 거부, 다른 값도 저장되지 않는다', async () => {
    setSiteSettings({ 'member.nickname.changeAllowed': false });
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, nickName: '새닉네임', userName: '함께 바꾼 새 이름' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.nickName).toBeTruthy();
    expectNothingWritten();
  });

  it('P-2f: 변경 금지 상태라도 닉네임을 바꾸지 않았다면 다른 필드는 저장된다', async () => {
    setSiteSettings({ 'member.nickname.changeAllowed': false });
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, userName: '새이름' });
    expect(result).toMatchObject({ ok: true });
    expect(mockUserUpdate).toHaveBeenCalledTimes(1);
  });

  it('P-2g: 존재하지 않는 그룹 id → 전체 거부', async () => {
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, groupIds: [10, 777], userName: '새이름' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.groupIds).toBeTruthy();
    expectNothingWritten();
  });

  it('P-2h: 대상 회원이 없으면 NOT_FOUND', async () => {
    mockUserFindUnique.mockResolvedValue(null);
    const c = await caller();
    await expect(c.updateProfile({ ...SAME })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expectNothingWritten();
  });

  // ---- AC-MEMB-004 ----------------------------------------------------------
  it('P-3 AC-004: 새 비밀번호는 argon2id 해시로만 저장되고 모든 세션이 무효화된다', async () => {
    const c = await caller();
    const PLAIN = 'Sup3r-Secret-Pw!';

    const result = await c.updateProfile({ ...SAME, newPassword: PLAIN });

    expect(result).toMatchObject({ ok: true });
    const data = (mockUserUpdate.mock.calls[0]![0] as { data: Record<string, unknown> }).data;
    expect(String(data.passwordHash)).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(data)).not.toContain(PLAIN);
    expect(data.passwordAlgo).toBe('argon2id');
    expect(mockRevokeAllSessions).toHaveBeenCalledTimes(1);
    expect(mockRevokeAllSessions).toHaveBeenCalledWith(2, 'PASSWORD_CHANGED', { prisma: txClient, actorId: 1 });
    // 응답·감사 기록 어디에도 평문이 없다
    expect(JSON.stringify(result)).not.toContain(PLAIN);
    expect(mockAdminLogCreate).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(mockAdminLogCreate.mock.calls[0]![0])).not.toContain(PLAIN);
    // 주의: 현재 auditLogger 는 .input() 앞에 있어 diff.input 이 항상 null 이다(기존 동작, 이 프로시저와 무관).
    // 따라서 "newPassword 가 [REDACTED] 로 기록된다" 는 단언은 지금 성립하지 않는다 — 평문 부재만 단언한다.
    // 입력 기록과 마스킹은 M8(감사 기록 대상·입력 보강) 에서 auditLogger 를 고칠 때 이 테스트에 추가한다.
  });

  // ---- REQ-MEMB-004 : 가입·재설정과 같은 비밀번호 정책 --------------------------
  it('P-3c: 흔한 비밀번호(COMMON_PASSWORDS)는 해시 전에 거부되고 아무것도 저장되지 않는다', async () => {
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, userName: '함께 바꾼 새 이름', newPassword: 'password' });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.newPassword).toBeTruthy();
      expect(result.code).toBe('VALIDATION_FAILED');
    }
    expectNothingWritten();
  });

  it.each([
    ['STRONG', 'onlyletters', '숫자가 없다'],
    ['VERY_STRONG', 'letters1234', '특수문자가 없다'],
  ])('P-3d: 사이트 보안수준 %s 에서 %s 비밀번호(%s)는 전체 거부', async (level, pw) => {
    setSiteSettings({ 'member.password.policyLevel': level });
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, userName: '함께 바꾼 새 이름', newPassword: pw });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.newPassword).toBeTruthy();
    expectNothingWritten();
  });

  it('P-3e: 보안수준 VERY_STRONG 을 만족하는 비밀번호는 저장된다', async () => {
    setSiteSettings({ 'member.password.policyLevel': 'VERY_STRONG' });
    const c = await caller();
    const result = await c.updateProfile({ ...SAME, newPassword: 'Sup3r-Secret-Pw!' });
    expect(result).toMatchObject({ ok: true });
    expect(mockRevokeAllSessions).toHaveBeenCalledTimes(1);
  });

  it('P-3b: 비밀번호를 비워 두면 해시도 세션 무효화도 없다', async () => {
    const c = await caller();
    await c.updateProfile({ ...SAME, userName: '새이름' });
    const data = (mockUserUpdate.mock.calls[0]![0] as { data: Record<string, unknown> }).data;
    expect(data).not.toHaveProperty('passwordHash');
    expect(mockRevokeAllSessions).not.toHaveBeenCalled();
  });

  // ---- AC-MEMB-005 ----------------------------------------------------------
  it('P-4 AC-005: 닉네임 변경 기록 저장이 켜져 있으면 관리자 id 와 함께 1건을 남기고, 수정 행이 AdminLog 에 남는다', async () => {
    const c = await caller();
    await c.updateProfile({ ...SAME, nickName: '새닉네임', emailAddress: 'new@example.com' });
    expect(mockNicknameLogCreate).toHaveBeenCalledTimes(1);
    expect(mockNicknameLogCreate).toHaveBeenCalledWith({
      data: { userId: 2, oldNickName: '회원일', newNickName: '새닉네임', changedByAdminId: 1 },
    });
    expect(mockAdminLogCreate).toHaveBeenCalledTimes(1);
    expect((mockAdminLogCreate.mock.calls[0]![0] as { data: { action: string } }).data.action).toBe('updateProfile');
  });

  it('P-4b AC-005: 기록 저장이 꺼져 있으면 닉네임 변경 기록 행을 만들지 않는다', async () => {
    setSiteSettings({ 'member.nickname.saveChangeLog': false });
    const c = await caller();
    await c.updateProfile({ ...SAME, nickName: '새닉네임' });
    expect(mockUserUpdate).toHaveBeenCalledTimes(1);
    expect(mockNicknameLogCreate).not.toHaveBeenCalled();
  });

  // ---- AC-MEMB-006 ----------------------------------------------------------
  it('P-5 AC-006: 마지막 관리자의 관리자 여부를 끄면 거부되고(LAST_ADMIN_PROTECTED) 아무것도 저장되지 않는다', async () => {
    mockUserFindUnique.mockResolvedValue({ ...TARGET, id: 1, isAdmin: true });
    mockToggleAdminRole.mockResolvedValue({ ok: false, code: 'LAST_ADMIN_PROTECTED' });
    const c = await caller();

    const result = await c.updateProfile({ ...SAME, userId: 1, isAdmin: false, userName: '함께 바꾼 새 이름' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.isAdmin).toBeTruthy();
      expect(result.code).toBe('LAST_ADMIN_PROTECTED');
    }
    // 프로필 쓰기는 상태·관리자 변경 뒤에 오므로 거부되면 시작되지 않는다
    expect(mockUserUpdate).not.toHaveBeenCalled();
    expect(mockNicknameLogCreate).not.toHaveBeenCalled();
  });

  it('P-6 AC-006: 관리자 여부는 toggleAdminRole 을 정확히 1회, 상태는 changeUserStatus 를 정확히 1회 거치고 같은 트랜잭션 클라이언트를 쓴다', async () => {
    const c = await caller();
    await c.updateProfile({ ...SAME, isAdmin: true, status: 'SUSPENDED' });

    expect(mockToggleAdminRole).toHaveBeenCalledTimes(1);
    expect(mockToggleAdminRole).toHaveBeenCalledWith(
      { targetUserId: 2, setAdmin: true, actorId: 1 },
      { prisma: txClient },
    );
    expect(mockChangeUserStatus).toHaveBeenCalledTimes(1);
    expect(mockChangeUserStatus).toHaveBeenCalledWith(
      { targetUserId: 2, newStatus: 'SUSPENDED', actorId: 1 },
      { prisma: txClient },
    );
  });

  it('P-6b AC-006: Prisma 쓰기 어디에도 data 에 isAdmin / status 키가 없다', async () => {
    const c = await caller();
    await c.updateProfile({ ...SAME, isAdmin: true, status: 'SUSPENDED', userName: '새이름', nickName: '새닉' });
    expect(mockUserUpdate).toHaveBeenCalled();
    for (const call of mockUserUpdate.mock.calls) {
      const data = (call[0] as { data: Record<string, unknown> }).data;
      expect(data).not.toHaveProperty('isAdmin');
      expect(data).not.toHaveProperty('status');
    }
  });

  it('P-6c: 상태 변경이 거부(자기 자신 등)되면 앞서 성공한 관리자 변경까지 롤백되도록 트랜잭션이 실패한다', async () => {
    mockChangeUserStatus.mockResolvedValue({ ok: false, code: 'SELF_ACTION_DENIED' });
    const c = await caller();

    const result = await c.updateProfile({ ...SAME, isAdmin: true, status: 'DENIED', userName: '새이름' });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.status).toBeTruthy();
    // 관리자 변경이 호출된 뒤에 상태 변경이 거부되었다 → 트랜잭션 콜백이 throw 로 끝나 호출자(Prisma)가 롤백한다
    expect(mockToggleAdminRole).toHaveBeenCalledTimes(1);
    await expect(mockTransaction.mock.results[0]!.value).rejects.toBeDefined();
    expect(mockUserUpdate).not.toHaveBeenCalled();
  });

  // ---- AC-MEMB-007 (저장 쪽) --------------------------------------------------
  it('P-7 AC-007: 이용 제한 종료일·제한 사유·거부 사유·관리자 메모를 저장하고, 비우면 null 로 지운다', async () => {
    const c = await caller();
    await c.updateProfile({
      ...SAME,
      restrictedUntil: '2026-12-10',
      restrictionReason: '도배',
      denyReason: '광고',
      adminMemo: '확인 필요',
    });
    const data1 = (mockUserUpdate.mock.calls[0]![0] as { data: Record<string, unknown> }).data;
    expect(data1.restrictedUntil).toEqual(new Date('2026-12-10T00:00:00.000Z'));
    expect(data1).toMatchObject({ restrictionReason: '도배', denyReason: '광고', adminMemo: '확인 필요' });

    mockUserUpdate.mockClear();
    mockUserFindUnique.mockResolvedValue({
      ...TARGET,
      restrictedUntil: new Date('2026-12-10T00:00:00.000Z'),
      restrictionReason: '도배',
      denyReason: '광고',
      adminMemo: '확인 필요',
    });
    await c.updateProfile({ ...SAME, restrictedUntil: null, restrictionReason: null, denyReason: null, adminMemo: null });
    const data2 = (mockUserUpdate.mock.calls[0]![0] as { data: Record<string, unknown> }).data;
    expect(data2).toMatchObject({
      restrictedUntil: null,
      restrictionReason: null,
      denyReason: null,
      adminMemo: null,
    });
  });

  it('P-7b: 날짜 형식이 아닌 종료일은 입력 검증에서 거부된다', async () => {
    const c = await caller();
    await expect(c.updateProfile({ ...SAME, restrictedUntil: '2026/12/10' })).rejects.toBeDefined();
    expectNothingWritten();
  });

  // ---- AC-MEMB-001 : 상세 화면 읽기 -------------------------------------------
  it('G-1 AC-001: getProfile → 식별 정보·상태·그룹·가입일·마지막 로그인·포인트 잔액·추가 항목 정의를 돌려주고 비밀번호 해시는 읽지도 않는다', async () => {
    setSiteSettings({
      'member.joinform.fields': [
        { key: 'email', label: '이메일', type: 'text', required: true, order: 0 },
        { key: 'phone', label: '전화', type: 'text', required: false, order: 5 },
      ],
      'member.nickname.changeAllowed': false,
    });
    mockUserFindUnique.mockResolvedValue({
      ...TARGET,
      createdAt: new Date('2026-01-02T03:04:05.000Z'),
      lastLoginAt: new Date('2026-11-01T00:00:00.000Z'),
      lastLoginIp: '203.0.113.5',
      pointBalance: 42,
      restrictedUntil: new Date('2026-12-10T00:00:00.000Z'),
      restrictionReason: '도배',
      denyReason: '광고',
      adminMemo: '확인 필요',
    });
    const c = await caller();

    const p = await c.getProfile({ userId: 2 });

    expect(p).toMatchObject({
      id: 2,
      loginId: 'member1',
      emailAddress: 'member1@example.com',
      userName: '홍길동',
      nickName: '회원일',
      status: 'APPROVED',
      isAdmin: false,
      allowMessages: true,
      groupIds: [10],
      pointBalance: 42,
      lastLoginIp: '203.0.113.5',
      restrictedUntil: '2026-12-10',
      restrictionReason: '도배',
      denyReason: '광고',
      adminMemo: '확인 필요',
      nicknameChangeAllowed: false,
      extraVars: { phone: '010-0000-0000' },
    });
    expect(p.customFields).toEqual([{ key: 'phone', label: '전화', type: 'text', required: false }]);
    expect(JSON.stringify(p)).not.toContain('passwordHash');
    const select = (mockUserFindUnique.mock.calls[0]![0] as { select: Record<string, unknown> }).select;
    expect(select).not.toHaveProperty('passwordHash');
    expect(select).not.toHaveProperty('twoFactorSecret');
  });

  it('G-2: getProfile → 없는 회원은 NOT_FOUND', async () => {
    mockUserFindUnique.mockResolvedValue(null);
    const c = await caller();
    await expect(c.getProfile({ userId: 999 })).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
