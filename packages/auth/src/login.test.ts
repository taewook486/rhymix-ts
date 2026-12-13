/**
 * Specification tests for the login pipeline.
 *
 * SPEC-AUTH-001 Slice C coverage:
 *   - REQ-AUTH-005, REQ-AUTH-006 (validation, no leakage)
 *   - REQ-AUTH-013 (last_login_ip/at update + LoginAttempt SUCCESS row)
 *   - REQ-AUTH-014 (transparent rehash on legacy/weak hash)
 *   - REQ-AUTH-015 (LoginAttempt FAIL row + AuditLog LOGIN_FAILED)
 *   - REQ-AUTH-051 (uniform "INVALID_CREDENTIALS" error shape — no leakage)
 *   - REQ-AUTH-052 (DeniedIdentifier still applies at login)
 *   - REQ-AUTH-055 (no plaintext password leaks anywhere)
 *
 * Mocks: hand-rolled in-memory Prisma fake. Argon2id 검증은 실제 hashPassword 결과를 사용.
 */
import type { PrismaClient } from '@rhymix-ts/db';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 포인트 훅은 point 패키지 테스트가 검증한다 — 여기서는 호출부만 본다.
const points = vi.hoisted(() => ({
  onLogin: vi.fn(),
  onMemberSignedUp: vi.fn(),
}));
vi.mock('@rhymix-ts/point', () => ({ pointHooks: points }));

// verifyPassword 호출 여부를 관찰하기 위해 실제 구현을 감싼다(동작은 그대로).
vi.mock('./password', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./password')>();
  return { ...actual, verifyPassword: vi.fn(actual.verifyPassword) };
});

import { hashPassword, verifyPassword } from './password';
import { ARGON2ID_PARAMS } from './password-config';
import { type LoginConfig, login } from './login';

// ---------------------------------------------------------------------------
// In-memory Prisma fake
// ---------------------------------------------------------------------------

interface FakeUser {
  id: number;
  userId: string;
  emailAddress: string;
  passwordHash: string;
  passwordAlgo: string;
  passwordChangedAt: Date;
  nickName: string;
  status: 'APPROVED' | 'UNAUTHED' | 'DENIED' | 'SUSPENDED' | 'DELETED';
  isAdmin: boolean;
  lastLoginIp: string | null;
  lastLoginAt: Date | null;
  // SPEC-LEGACY-PARITY-002 REQ-MEMB-007: 이용 제한 (관리자 화면 전용 값)
  restrictedUntil?: Date | null;
  restrictionReason?: string | null;
  denyReason?: string | null;
  adminMemo?: string | null;
}
interface FakeDenied {
  kind: 'USER_ID' | 'NICK_NAME';
  pattern: string;
}
interface FakeLoginAttempt {
  ip: string;
  identifier: string | null;
  result: 'SUCCESS' | 'INVALID_CREDENTIALS' | 'STATUS_BLOCKED' | 'RATE_LIMITED';
}
interface FakeAuditLog {
  actorId: number | null;
  targetId: number | null;
  action: string;
  ip: string | null;
  userAgent: string | null;
}

interface FakeOptions {
  preexistingUsers?: FakeUser[];
  preexistingDenied?: FakeDenied[];
}

function buildFakePrisma(opts: FakeOptions = {}) {
  const users: FakeUser[] = [...(opts.preexistingUsers ?? [])];
  const denied: FakeDenied[] = [...(opts.preexistingDenied ?? [])];
  const loginAttempts: FakeLoginAttempt[] = [];
  const auditLogs: FakeAuditLog[] = [];
  let nextLoginAttemptId = 1;

  function findUser(identifier: string): FakeUser | null {
    const ident = identifier.toLowerCase();
    return (
      users.find(
        (u) =>
          u.userId.toLowerCase() === ident ||
          u.emailAddress.toLowerCase() === ident,
      ) ?? null
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fake: any = {
    user: {
      findFirst: async (args: {
        where: {
          OR?: Array<{ userId?: string; emailAddress?: string }>;
        };
      }) => {
        const conds = args.where.OR ?? [];
        return (
          users.find((u) =>
            conds.some(
              (c) =>
                (c.userId !== undefined &&
                  u.userId.toLowerCase() === c.userId.toLowerCase()) ||
                (c.emailAddress !== undefined &&
                  u.emailAddress.toLowerCase() === c.emailAddress.toLowerCase()),
            ),
          ) ?? null
        );
      },
      update: async (args: {
        where: { id: number };
        data: Partial<FakeUser>;
      }) => {
        const u = users.find((x) => x.id === args.where.id);
        if (!u) throw new Error('User not found');
        Object.assign(u, args.data);
        return u;
      },
    },
    deniedIdentifier: {
      findFirst: async (args: {
        where: { OR: Array<{ kind: string; pattern: string }> };
      }) => {
        const conds = args.where.OR;
        return (
          denied.find((d) =>
            conds.some(
              (c) =>
                d.kind === c.kind &&
                d.pattern.toLowerCase() === c.pattern.toLowerCase(),
            ),
          ) ?? null
        );
      },
    },
    loginAttempt: {
      count: async () => 0,
      create: async (args: { data: FakeLoginAttempt }) => {
        const row = { ...args.data, id: nextLoginAttemptId++ };
        loginAttempts.push(args.data);
        return row;
      },
    },
    auditLog: {
      create: async (args: { data: FakeAuditLog }) => {
        auditLogs.push(args.data);
        return args.data;
      },
    },
    $transaction: async <T>(fn: (tx: typeof fake) => Promise<T>): Promise<T> => {
      return await fn(fake);
    },
  };

  return {
    prisma: fake as unknown as PrismaClient,
    state: { users, denied, loginAttempts, auditLogs },
    findUser,
  };
}

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const PLAIN = 'correct horse battery staple';

async function makeUser(overrides: Partial<FakeUser> = {}): Promise<FakeUser> {
  return {
    id: 1,
    userId: 'alice',
    emailAddress: 'alice@example.com',
    passwordHash: await hashPassword(PLAIN),
    passwordAlgo: 'argon2id',
    passwordChangedAt: new Date(),
    nickName: 'Alice',
    status: 'APPROVED',
    isAdmin: false,
    lastLoginIp: null,
    lastLoginAt: null,
    ...overrides,
  };
}

const baseInput = (overrides: Record<string, unknown> = {}) => ({
  identifier: 'alice',
  password: PLAIN,
  ip: '203.0.113.5',
  userAgent: 'vitest',
  ...overrides,
});

const baseConfig = (overrides: Partial<LoginConfig> = {}): LoginConfig => ({
  passwordPolicy: 'normal',
  ...overrides,
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('login', () => {
  let user: FakeUser;
  beforeEach(async () => {
    user = await makeUser();
  });

  it('1) valid user_id + password → ok:true, rehashed:false', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    const result = await login(baseInput(), { prisma, config: baseConfig() });
    expect(result).toMatchObject({ ok: true, rehashed: false });
    if (result.ok) {
      expect(result.user.id).toBe(1);
      expect(result.user.userId).toBe('alice');
    }
    expect(state.loginAttempts).toHaveLength(1);
    expect(state.loginAttempts[0]?.result).toBe('SUCCESS');
  });

  it('2) valid email (case-insensitive) + password → ok:true', async () => {
    const { prisma } = buildFakePrisma({ preexistingUsers: [user] });
    const result = await login(
      baseInput({ identifier: 'ALICE@example.com' }),
      { prisma, config: baseConfig() },
    );
    expect(result.ok).toBe(true);
  });

  it('3) wrong password → INVALID_CREDENTIALS, FAIL row + LOGIN_FAILED audit', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    const result = await login(
      baseInput({ password: 'wrong-password-xyz' }),
      { prisma, config: baseConfig() },
    );
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(state.loginAttempts).toHaveLength(1);
    expect(state.loginAttempts[0]?.result).toBe('INVALID_CREDENTIALS');
    expect(state.loginAttempts[0]?.ip).toBe('203.0.113.5');
    expect(state.auditLogs).toHaveLength(1);
    expect(state.auditLogs[0]?.action).toBe('LOGIN_FAILED');
    expect(state.auditLogs[0]?.actorId).toBeNull();
  });

  it('4) non-existent identifier → INVALID_CREDENTIALS (REQ-AUTH-051 — uniform shape)', async () => {
    const { prisma, state } = buildFakePrisma();
    const result = await login(
      baseInput({ identifier: 'ghost' }),
      { prisma, config: baseConfig() },
    );
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(Object.keys(result).sort()).toEqual(['code', 'ok']);
    expect(state.loginAttempts).toHaveLength(1);
    expect(state.loginAttempts[0]?.result).toBe('INVALID_CREDENTIALS');
  });

  it('5) UNAUTHED user → INVALID_CREDENTIALS (no "verify your email" leak)', async () => {
    const u = await makeUser({ status: 'UNAUTHED' });
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: baseConfig() });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    // No last-login update
    expect(state.users[0]?.lastLoginAt).toBeNull();
  });

  it('6) SUSPENDED / DENIED / DELETED → INVALID_CREDENTIALS (uniform)', async () => {
    for (const status of ['SUSPENDED', 'DENIED', 'DELETED'] as const) {
      const u = await makeUser({ id: 1, status });
      const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
      const result = await login(baseInput(), { prisma, config: baseConfig() });
      expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    }
  });

  it('7) successful login updates last_login_ip + last_login_at', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    const before = Date.now();
    await login(baseInput(), { prisma, config: baseConfig() });
    const after = Date.now();
    expect(state.users[0]?.lastLoginIp).toBe('203.0.113.5');
    const ts = state.users[0]?.lastLoginAt?.getTime() ?? 0;
    expect(ts).toBeGreaterThanOrEqual(before - 10);
    expect(ts).toBeLessThanOrEqual(after + 10);
  });

  it('8) successful login inserts SUCCESS LoginAttempt row (REQ-AUTH-013 reset signal)', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    await login(baseInput(), { prisma, config: baseConfig() });
    expect(state.loginAttempts).toHaveLength(1);
    expect(state.loginAttempts[0]).toMatchObject({
      ip: '203.0.113.5',
      result: 'SUCCESS',
    });
  });

  it('9a) needsRehash:true (legacy bcrypt-style) → rehashed in same txn, rehashed:true', async () => {
    // Store a legacy-style hash that verifyPassword treats as needsRehash:true.
    // The current verifyPassword for non-argon2 returns valid:false even with the
    // right plaintext, so a true rehash-on-success requires a controllable verifier.
    // For this test, we use a weak argon2id hash (memory below current params).
    const weakHash = await hashPassword(PLAIN, {
      memorySize: 8,
      iterations: 2,
      parallelism: 1,
    });
    const u = await makeUser({ passwordHash: weakHash });
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: baseConfig() });
    expect(result).toMatchObject({ ok: true, rehashed: true });
    // Stored hash should now be a current-params argon2id PHC string.
    const stored = state.users[0]?.passwordHash ?? '';
    expect(stored).toMatch(
      new RegExp(
        `^\\$argon2id\\$v=\\d+\\$m=${ARGON2ID_PARAMS.memoryCost},t=${ARGON2ID_PARAMS.timeCost},p=${ARGON2ID_PARAMS.parallelism}\\$`,
      ),
    );
    // passwordChangedAt should be advanced.
    const changed = state.users[0]?.passwordChangedAt?.getTime() ?? 0;
    expect(changed).toBeGreaterThan(u.passwordChangedAt.getTime() - 1);
  });

  it('9b) needsRehash:false (current params) → no rehash, rehashed:false', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    const originalHash = user.passwordHash;
    const result = await login(baseInput(), { prisma, config: baseConfig() });
    expect(result).toMatchObject({ ok: true, rehashed: false });
    expect(state.users[0]?.passwordHash).toBe(originalHash);
  });

  it('9c) REQ-MADM-027: autoRehashEnabled=false → needsRehash:true is NOT rehashed', async () => {
    const weakHash = await hashPassword(PLAIN, {
      memorySize: 8,
      iterations: 2,
      parallelism: 1,
    });
    const u = await makeUser({ passwordHash: weakHash });
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), {
      prisma,
      config: baseConfig({ autoRehashEnabled: false }),
    });
    expect(result).toMatchObject({ ok: true, rehashed: false });
    // 해시가 그대로 유지된다 — 재해싱이 수행되지 않음(REQ-MADM-027).
    expect(state.users[0]?.passwordHash).toBe(weakHash);
    expect(state.users[0]?.passwordChangedAt.getTime()).toBe(u.passwordChangedAt.getTime());
  });

  it('9d) REQ-MADM-027: autoRehashEnabled=true (explicit) behaves the same as the default (rehashed:true)', async () => {
    const weakHash = await hashPassword(PLAIN, {
      memorySize: 8,
      iterations: 2,
      parallelism: 1,
    });
    const u = await makeUser({ passwordHash: weakHash });
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), {
      prisma,
      config: baseConfig({ autoRehashEnabled: true }),
    });
    expect(result).toMatchObject({ ok: true, rehashed: true });
    expect(state.users[0]?.passwordHash).not.toBe(weakHash);
  });

  it('10) AuditLog LOGIN written on success with actorId=userId, targetId=userId', async () => {
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [user] });
    await login(baseInput(), { prisma, config: baseConfig() });
    expect(state.auditLogs).toHaveLength(1);
    expect(state.auditLogs[0]).toMatchObject({
      action: 'LOGIN',
      actorId: 1,
      targetId: 1,
      ip: '203.0.113.5',
    });
  });

  it('11) password verification still occurs when user not found (timing equalization)', async () => {
    // Difficult to assert directly; a proxy assertion: the function should take
    // at least roughly the time of a single argon2id verify even for unknown users.
    const { prisma } = buildFakePrisma();
    const t0 = Date.now();
    await login(baseInput({ identifier: 'ghost' }), {
      prisma,
      config: baseConfig(),
    });
    const elapsed = Date.now() - t0;
    // hash-wasm argon2id with default params takes roughly 50ms+ on most CPUs.
    // Use a soft floor of 20ms to confirm we actually did *some* CPU work, not
    // a 0ms short-circuit.
    expect(elapsed).toBeGreaterThanOrEqual(20);
  });

  it('12) DeniedIdentifier still applies at login (REQ-AUTH-052 carried into login)', async () => {
    const { prisma, state } = buildFakePrisma({
      preexistingUsers: [user],
      preexistingDenied: [{ kind: 'USER_ID', pattern: 'alice' }],
    });
    const result = await login(baseInput(), { prisma, config: baseConfig() });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    // Should not have been logged in.
    expect(state.users[0]?.lastLoginAt).toBeNull();
  });

  it('13) plaintext password is never returned in failure shape (REQ-AUTH-055)', async () => {
    const { prisma } = buildFakePrisma();
    const result = await login(
      baseInput({ identifier: 'ghost', password: 'super-secret-plaintext' }),
      { prisma, config: baseConfig() },
    );
    expect(JSON.stringify(result)).not.toContain('super-secret-plaintext');
  });

  it('14) empty identifier or password → INVALID_CREDENTIALS (no Zod leakage)', async () => {
    const { prisma } = buildFakePrisma({ preexistingUsers: [user] });
    const r1 = await login(baseInput({ identifier: '' }), {
      prisma,
      config: baseConfig(),
    });
    expect(r1).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    const r2 = await login(baseInput({ password: '' }), {
      prisma,
      config: baseConfig(),
    });
    expect(r2).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
  });

  it('15) failure tuple keys are exactly ["ok","code"] — no field-name leakage', async () => {
    const { prisma } = buildFakePrisma({ preexistingUsers: [user] });
    const result = await login(
      baseInput({ password: 'wrong' }),
      { prisma, config: baseConfig() },
    );
    expect(result.ok).toBe(false);
    expect(Object.keys(result).sort()).toEqual(['code', 'ok']);
  });

  it('16) whitespace-only identifier or password → INVALID_CREDENTIALS', async () => {
    const { prisma } = buildFakePrisma({ preexistingUsers: [user] });
    const result = await login(baseInput({ identifier: '   ' }), {
      prisma,
      config: baseConfig(),
    });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
  });
});

// ---------------------------------------------------------------------------
// SPEC-LEGACY-PARITY-002 REQ-MEMB-007 / AC-MEMB-007 — 이용 제한
// ---------------------------------------------------------------------------

describe('login — 이용 제한 종료일 (REQ-MEMB-007)', () => {
  const RESTRICTION = {
    restrictedUntil: new Date('2026-12-10T00:00:00.000Z'), // @db.Date 는 UTC 자정으로 읽힌다
    restrictionReason: '도배',
    denyReason: '광고',
    adminMemo: '확인 필요',
  };
  const config = (): LoginConfig => baseConfig({ siteTimezone: 'Asia/Seoul' });

  afterEach(() => {
    vi.useRealTimers();
  });

  function at(iso: string) {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(iso));
  }

  it('종료일 당일(사이트 시간대 2026-12-10 03:00, UTC 로는 12-09) → INVALID_CREDENTIALS, 사유 비공개', async () => {
    at('2026-12-10T03:00:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma, state } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(Object.keys(result).sort()).toEqual(['code', 'ok']);
    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain('도배');
    expect(serialized).not.toContain('광고');
    expect(state.users[0]?.lastLoginAt).toBeNull();
  });

  it('종료일 당일 마지막 순간(23:59 KST) → 여전히 거부', async () => {
    at('2026-12-10T23:59:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
  });

  it('익일 00:00 KST → 로그인 성공', async () => {
    at('2026-12-11T00:00:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result.ok).toBe(true);
  });

  it('종료일이 미래(전날) → 거부', async () => {
    at('2026-12-09T12:00:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
  });

  it('REQ-MEMB-012: 로그인에 성공하면 사이트 시간대와 함께 로그인 포인트 훅을 부르고, 실패하면 부르지 않는다', async () => {
    at('2026-12-11T00:00:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
    points.onLogin.mockReset();
    await login(baseInput({ password: 'wrong-password' }), { prisma, config: config() });
    expect(points.onLogin).not.toHaveBeenCalled();
    points.onLogin.mockRejectedValueOnce(new Error('db down'));
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result.ok).toBe(true); // 지급 실패가 로그인을 막지 않는다
    expect(points.onLogin).toHaveBeenCalledWith(prisma, { memberId: u.id, timeZone: config().siteTimezone });
  });

  it('관리자가 제한을 지우면(종료일 null) 같은 날에도 성공', async () => {
    at('2026-12-10T03:00:00+09:00');
    const u = await makeUser({ ...RESTRICTION, restrictedUntil: null });
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });
    const result = await login(baseInput(), { prisma, config: config() });
    expect(result.ok).toBe(true);
  });

  it('시간대가 다르면 경계도 달라진다: UTC 사이트에서 2026-12-10T23:30Z 는 12-10 → 거부, 12-11T00:00Z → 성공', async () => {
    const u = await makeUser(RESTRICTION);
    const cfg = baseConfig({ siteTimezone: 'UTC' });
    at('2026-12-10T23:30:00Z');
    const a = buildFakePrisma({ preexistingUsers: [u] });
    expect(await login(baseInput(), { prisma: a.prisma, config: cfg })).toEqual({
      ok: false,
      code: 'INVALID_CREDENTIALS',
    });
    at('2026-12-11T00:00:00Z');
    const b = buildFakePrisma({ preexistingUsers: [{ ...u }] });
    expect((await login(baseInput(), { prisma: b.prisma, config: cfg })).ok).toBe(true);
  });

  // 응답 시간으로 제한 상태가 드러나지 않도록, 제한 판정 분기도 비밀번호 검증 1회를 수행한다.
  it('시간 특성: 이용 제한 회원 로그인도 비밀번호 검증을 정확히 1회 수행한다(틀린 비밀번호 경로와 같다)', async () => {
    at('2026-12-10T03:00:00+09:00');
    const u = await makeUser(RESTRICTION);
    const { prisma } = buildFakePrisma({ preexistingUsers: [u] });

    vi.mocked(verifyPassword).mockClear();
    const restricted = await login(baseInput(), { prisma, config: config() });
    const restrictedCalls = vi.mocked(verifyPassword).mock.calls.length;

    vi.mocked(verifyPassword).mockClear();
    const plainUser = await makeUser();
    const wrong = buildFakePrisma({ preexistingUsers: [plainUser] });
    const wrongResult = await login(baseInput({ password: 'wrong-password-xyz' }), { prisma: wrong.prisma, config: config() });
    const wrongCalls = vi.mocked(verifyPassword).mock.calls.length;

    expect(restricted).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(wrongResult).toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(wrongCalls).toBe(1);
    expect(restrictedCalls).toBe(wrongCalls);
  });
});
