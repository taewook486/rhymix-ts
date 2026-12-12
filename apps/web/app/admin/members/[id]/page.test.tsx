// @vitest-environment jsdom
/**
 * 회원 상세·수정 화면 렌더 테스트 — SPEC-LEGACY-PARITY-002 M2 (AC-MEMB-001, AC-MEMB-007 화면 쪽).
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

const PROFILE = {
  id: 2,
  loginId: 'member1',
  emailAddress: 'member1@example.com',
  userName: '홍길동',
  nickName: '회원일',
  status: 'APPROVED',
  isAdmin: false,
  allowMessages: true,
  extraVars: { phone: '010-0000-0000', agree: true },
  restrictedUntil: '2026-12-10',
  restrictionReason: '도배',
  denyReason: '광고',
  adminMemo: '확인 필요',
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
  lastLoginAt: new Date('2026-11-01T00:00:00.000Z'),
  lastLoginIp: '203.0.113.5',
  pointBalance: 1234,
  groupIds: [10],
  customFields: [
    { key: 'phone', label: '전화번호', type: 'text', required: false },
    { key: 'agree', label: '수신 동의', type: 'checkbox', required: false },
  ],
  nicknameChangeAllowed: true,
};

const mockGetProfile = vi.fn().mockResolvedValue(PROFILE);
const mockGroupList = vi.fn().mockResolvedValue([
  { id: 10, title: '정회원', memberCount: 3, isDefault: false },
  { id: 11, title: '준회원', memberCount: 1, isDefault: true },
]);

vi.mock('@/lib/trpc/server', () => ({
  getServerCaller: vi.fn().mockResolvedValue({
    admin: {
      user: { getProfile: (...a: unknown[]) => mockGetProfile(...a) },
      group: { list: (...a: unknown[]) => mockGroupList(...a) },
    },
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
const mockPointConfig = vi.fn().mockResolvedValue(null);
vi.mock('@rhymix-ts/db', () => ({
  prisma: { sitePointConfig: { findUnique: (...a: unknown[]) => mockPointConfig(...a) } },
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
}));

async function renderPage(id = '2') {
  const { default: Page } = await import('./page');
  const el = await Page({ params: Promise.resolve({ id }) });
  return render(el as React.ReactElement);
}

describe('AdminMemberDetailPage (LGP-002 M2)', () => {
  it('AC-001: 식별 정보·상태·그룹·가입일·마지막 로그인 시각과 IP·포인트 잔액을 보여 준다', async () => {
    const { container, getByText } = await renderPage();
    const text = container.textContent ?? '';

    expect((container.querySelector('input[name="loginId"]') as HTMLInputElement).value).toBe('member1');
    expect((container.querySelector('input[name="emailAddress"]') as HTMLInputElement).value).toBe('member1@example.com');
    expect((container.querySelector('input[name="userName"]') as HTMLInputElement).value).toBe('홍길동');
    expect((container.querySelector('input[name="nickName"]') as HTMLInputElement).value).toBe('회원일');
    expect((container.querySelector('select[name="status"]') as HTMLSelectElement).value).toBe('APPROVED');
    expect((container.querySelector('input[name="isAdmin"]') as HTMLInputElement).checked).toBe(false);
    expect((container.querySelector('input[name="groupIds"][value="10"]') as HTMLInputElement).checked).toBe(true);
    expect((container.querySelector('input[name="groupIds"][value="11"]') as HTMLInputElement).checked).toBe(false);
    expect(text).toContain('203.0.113.5');
    expect(text).toContain('1,234');
    expect(text).toContain('2026');
    expect(getByText(/회원 상세/)).toBeTruthy();
  });

  it('AC-MEMB-011: 저장한 포인트 이름을 잔액에 붙이고, 없거나 비면 "P"', async () => {
    mockPointConfig.mockResolvedValueOnce({ pointName: '코인' });
    expect((await renderPage()).container.textContent).toContain('1,234 코인');
    mockPointConfig.mockResolvedValueOnce({ pointName: ' ' });
    expect((await renderPage()).container.textContent).toContain('1,234 P');
  });

  it('AC-001: 포인트 이력과 닉네임 변경 기록으로 가는 링크가 있다', async () => {
    const { container } = await renderPage();
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/admin/members/2/points');
    expect(hrefs).toContain('/admin/members/nickname-log');
    expect(hrefs).toContain('/admin/members');
  });

  it('REQ-MEMB-002: 가입 양식 추가 항목이 값과 함께 입력 칸으로 나온다 (체크박스는 숨은 false 와 함께)', async () => {
    const { container } = await renderPage();
    expect((container.querySelector('input[name="extra:phone"]') as HTMLInputElement).value).toBe('010-0000-0000');
    expect((container.querySelector('input[type="checkbox"][name="extraBool:agree"]') as HTMLInputElement).checked).toBe(true);
    expect((container.querySelector('input[type="hidden"][name="extraBool:agree"]') as HTMLInputElement).value).toBe('false');
  });

  it('AC-007: 이용 제한 종료일·제한 사유·거부 사유·관리자 메모 네 값이 상세 화면에 보인다', async () => {
    const { container } = await renderPage();
    expect((container.querySelector('input[name="restrictedUntil"]') as HTMLInputElement).value).toBe('2026-12-10');
    expect((container.querySelector('[name="restrictionReason"]') as HTMLInputElement).value).toBe('도배');
    expect((container.querySelector('[name="denyReason"]') as HTMLInputElement).value).toBe('광고');
    expect((container.querySelector('[name="adminMemo"]') as HTMLTextAreaElement).value).toBe('확인 필요');
  });

  it('REQ-MEMB-004: 새 비밀번호 칸은 비어 있고 자동완성이 꺼져 있다', async () => {
    const { container } = await renderPage();
    const pw = container.querySelector('input[name="newPassword"]') as HTMLInputElement;
    expect(pw.type).toBe('password');
    expect(pw.value).toBe('');
    expect(pw.getAttribute('autocomplete')).toBe('new-password');
  });

  it('닉네임 변경이 금지된 사이트면 닉네임 칸이 잠기고 안내가 보인다', async () => {
    mockGetProfile.mockResolvedValueOnce({ ...PROFILE, nicknameChangeAllowed: false });
    const { container } = await renderPage();
    expect((container.querySelector('input[name="nickName"]') as HTMLInputElement).readOnly).toBe(true);
    expect(container.textContent).toContain('닉네임 변경이 허용되지 않');
  });

  it('id 가 숫자가 아니면 notFound', async () => {
    await expect(renderPage('abc')).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('없는 회원(NOT_FOUND)이면 notFound', async () => {
    mockGetProfile.mockRejectedValueOnce(Object.assign(new Error('nf'), { code: 'NOT_FOUND' }));
    await expect(renderPage('999')).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
