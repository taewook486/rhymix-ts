// @vitest-environment jsdom
/**
 * 회원 수정 폼 동작 테스트 — SPEC-LEGACY-PARITY-002 M2.
 *
 * 브라우저 확인에서 발견한 결함의 회귀 방지: 서버가 저장을 거부하면(React 19 폼 액션) 비제어 입력이
 * 초기값으로 되돌아가, 관리자가 방금 입력한 값은 사라지고 오류 메시지만 엉뚱한 값 옆에 남았다.
 * 거부되어도 입력한 값이 그대로 남아야 오류가 어느 값에 대한 것인지 알 수 있다.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';

const mockAction = vi.fn();
vi.mock('./actions', () => ({
  updateMemberAction: (...a: unknown[]) => mockAction(...a),
}));

import { MemberEditForm } from './MemberEditForm';

const PROPS = {
  profile: {
    id: 2,
    loginId: 'member1',
    emailAddress: 'member1@example.com',
    userName: '홍길동',
    nickName: '회원일',
    status: 'APPROVED',
    isAdmin: false,
    allowMessages: true,
    extraVars: {},
    restrictedUntil: null,
    restrictionReason: null,
    denyReason: null,
    adminMemo: null,
    groupIds: [],
    nicknameChangeAllowed: true,
  },
  groups: [],
  customFields: [],
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('MemberEditForm', () => {
  it('저장이 거부돼도 방금 입력한 값이 그대로 남고, 오류가 그 필드 아래에 보인다', async () => {
    mockAction.mockResolvedValue({ errors: { emailAddress: '이미 사용 중인 이메일입니다.' } });
    const { container, getByText, getByRole } = render(<MemberEditForm {...PROPS} />);

    fireEvent.change(container.querySelector('input[name="emailAddress"]')!, { target: { value: 'admin@example.com' } });
    fireEvent.change(container.querySelector('input[name="userName"]')!, { target: { value: '새 이름' } });
    fireEvent.click(getByRole('button', { name: '저장' }));

    await waitFor(() => expect(getByText('이미 사용 중인 이메일입니다.')).toBeTruthy());
    expect((container.querySelector('input[name="emailAddress"]') as HTMLInputElement).value).toBe('admin@example.com');
    expect((container.querySelector('input[name="userName"]') as HTMLInputElement).value).toBe('새 이름');
  });

  it('제출한 FormData 에 입력한 값이 담긴다', async () => {
    mockAction.mockResolvedValue({ saved: true });
    const { container, getByRole } = render(<MemberEditForm {...PROPS} />);

    fireEvent.change(container.querySelector('input[name="nickName"]')!, { target: { value: '새닉네임' } });
    fireEvent.click(getByRole('button', { name: '저장' }));

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    const fd = mockAction.mock.calls[0]![1] as FormData;
    expect(fd.get('nickName')).toBe('새닉네임');
    expect(fd.get('userId')).toBe('2');
  });

  it('저장에 성공하면 "저장되었습니다." 가 보이고 새 비밀번호 칸이 비워진다', async () => {
    mockAction.mockResolvedValue({ saved: true });
    const { container, getByRole, getByText } = render(<MemberEditForm {...PROPS} />);
    const pw = container.querySelector('input[name="newPassword"]') as HTMLInputElement;

    fireEvent.change(pw, { target: { value: 'Sup3r-Secret-Pw!' } });
    fireEvent.click(getByRole('button', { name: '저장' }));

    await waitFor(() => expect(getByText('저장되었습니다.')).toBeTruthy());
    expect(pw.value).toBe('');
  });
});
