/**
 * 회원 상세 저장 Server Action — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-002~007).
 * FormData → admin.user.updateProfile 입력 변환과 결과 매핑을 고정한다.
 *
 * @vitest-environment node
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdateProfile = vi.fn();
const mockRevalidatePath = vi.fn();

vi.mock('@/lib/trpc/server', () => ({
  getServerCaller: vi.fn(async () => ({ admin: { user: { updateProfile: (...a: unknown[]) => mockUpdateProfile(...a) } } })),
}));
vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => mockRevalidatePath(...a) }));

function form(entries: Array<[string, string]>): FormData {
  const f = new FormData();
  for (const [k, v] of entries) f.append(k, v);
  return f;
}

const BASE: Array<[string, string]> = [
  ['userId', '2'],
  ['loginId', 'member1'],
  ['emailAddress', 'member1@example.com'],
  ['userName', '홍길동'],
  ['nickName', '회원일'],
  ['status', 'APPROVED'],
  ['groupIds', '10'],
  ['groupIds', '11'],
  ['isAdmin', 'on'],
  ['restrictedUntil', ''],
  ['restrictionReason', ''],
  ['denyReason', ''],
  ['adminMemo', ''],
  ['newPassword', ''],
];

describe('updateMemberAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateProfile.mockResolvedValue({ ok: true, id: 2 });
  });

  it('FormData 를 updateProfile 입력으로 변환한다: 체크박스·빈 값·그룹 다중·추가 항목', async () => {
    const { updateMemberAction } = await import('./actions');
    const res = await updateMemberAction(
      {},
      form([
        ...BASE,
        // allowMessages 체크박스는 체크 해제 상태라 폼에 없다
        ['extra:phone', '010-1111-2222'],
        ['extraBool:agree', 'false'],
        ['extraBool:agree', 'true'], // 숨은 false 뒤에 체크된 true — 마지막 값이 이긴다
      ]),
    );

    expect(res).toEqual({ saved: true });
    expect(mockUpdateProfile).toHaveBeenCalledWith({
      userId: 2,
      loginId: 'member1',
      emailAddress: 'member1@example.com',
      userName: '홍길동',
      nickName: '회원일',
      status: 'APPROVED',
      isAdmin: true,
      groupIds: [10, 11],
      allowMessages: false,
      extraVars: { phone: '010-1111-2222', agree: true },
      newPassword: undefined,
      restrictedUntil: null,
      restrictionReason: null,
      denyReason: null,
      adminMemo: null,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/members/2');
  });

  it('이용 제한 네 값과 새 비밀번호를 그대로 넘긴다', async () => {
    const { updateMemberAction } = await import('./actions');
    await updateMemberAction(
      {},
      form([
        ...BASE.filter(([k]) => !['restrictedUntil', 'restrictionReason', 'denyReason', 'adminMemo', 'newPassword'].includes(k)),
        ['restrictedUntil', '2026-12-10'],
        ['restrictionReason', '도배'],
        ['denyReason', '광고'],
        ['adminMemo', '확인 필요'],
        ['newPassword', 'Sup3r-Secret-Pw!'],
        ['allowMessages', 'on'],
      ]),
    );
    expect(mockUpdateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        restrictedUntil: '2026-12-10',
        restrictionReason: '도배',
        denyReason: '광고',
        adminMemo: '확인 필요',
        newPassword: 'Sup3r-Secret-Pw!',
        allowMessages: true,
      }),
    );
  });

  it('검증 실패(ok:false)는 필드별 오류를 돌려주고 저장 완료로 취급하지 않는다', async () => {
    mockUpdateProfile.mockResolvedValue({ ok: false, code: 'VALIDATION_FAILED', errors: { emailAddress: '이미 사용 중인 이메일입니다.' } });
    const { updateMemberAction } = await import('./actions');
    const res = await updateMemberAction({}, form(BASE));
    expect(res).toEqual({ errors: { emailAddress: '이미 사용 중인 이메일입니다.' } });
    expect(mockRevalidatePath).not.toHaveBeenCalled();
  });

  it('userId 가 숫자가 아니면 호출하지 않고 오류를 돌려준다', async () => {
    const { updateMemberAction } = await import('./actions');
    const res = await updateMemberAction({}, form([...BASE.filter(([k]) => k !== 'userId'), ['userId', 'abc']]));
    expect(res.error).toBeTruthy();
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });

  it('입력 검증 오류(zod)는 error 로, 알 수 없는 예외도 error 로 돌려준다(비밀번호 평문을 싣지 않는다)', async () => {
    const { TRPCError } = await import('@trpc/server');
    mockUpdateProfile.mockRejectedValue(new TRPCError({ code: 'BAD_REQUEST', message: '입력값을 확인해주세요.' }));
    const { updateMemberAction } = await import('./actions');
    const res = await updateMemberAction({}, form([...BASE.filter(([k]) => k !== 'newPassword'), ['newPassword', 'Sup3r-Secret-Pw!']]));
    expect(res.error).toBe('입력값을 확인해주세요.');
    expect(JSON.stringify(res)).not.toContain('Sup3r-Secret-Pw!');

    mockUpdateProfile.mockRejectedValue(new Error('boom Sup3r-Secret-Pw!'));
    const res2 = await updateMemberAction({}, form(BASE));
    expect(res2.error).toBe('회원 정보를 저장하는 중 오류가 발생했습니다.');
  });
});
