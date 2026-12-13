// @vitest-environment jsdom
/**
 * 회원 설정 — "기능 설정" 탭 — SPEC-LEGACY-PARITY-002 M7 (REQ-MEMB-010, AC-MEMB-010).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { FeatureSettingsForm } from './forms';

vi.mock('./actions', () => ({
  updateDefaultSettingsAction: vi.fn(),
  updateSignupSettingsAction: vi.fn(),
  updateLoginSettingsAction: vi.fn(),
  updateAgreementSettingsAction: vi.fn(),
  updateDesignSettingsAction: vi.fn(),
  updateFeatureSettingsAction: vi.fn(),
}));

const MEMBER_MENU_TOGGLES = [
  ['scrappedDocuments', '스크랩'],
  ['savedDocuments', '저장함'],
  ['myDocuments', '작성 글'],
  ['myComments', '작성 댓글'],
  ['activeLogins', '자동 로그인 관리'],
  ['authLog', '본인 인증 로그'],
  ['nicknameLog', '닉네임 변경 기록'],
] as const;

type Initial = Parameters<typeof FeatureSettingsForm>[0]['initial'];

function initialWith(memberMenu: boolean, overrides: Partial<Initial> = {}): Initial {
  return {
    allowProfileImage: true,
    allowSignature: true,
    exposeInMemberSearch: true,
    allowMessages: true,
    scrappedDocuments: memberMenu,
    savedDocuments: memberMenu,
    myDocuments: memberMenu,
    myComments: memberMenu,
    activeLogins: memberMenu,
    authLog: memberMenu,
    nicknameLog: memberMenu,
    ...overrides,
  };
}

function checkbox(name: string): HTMLInputElement {
  return screen.getByRole('checkbox', { name });
}

describe('FeatureSettingsForm — 방문자 회원 메뉴 토글 7종', () => {
  afterEach(cleanup);

  it('7개 값이 모두 true 면 "방문자 회원 메뉴" 묶음의 체크박스 7개가 모두 켜져 있다', () => {
    render(<FeatureSettingsForm initial={initialWith(true)} />);

    const group = within(screen.getByRole('group', { name: '방문자 회원 메뉴' }));
    for (const [, label] of MEMBER_MENU_TOGGLES) {
      expect(group.getByRole<HTMLInputElement>('checkbox', { name: label }).checked).toBe(true);
    }
  });

  it('7개 값이 모두 false 면 체크박스 7개가 모두 꺼져 있다', () => {
    render(<FeatureSettingsForm initial={initialWith(false)} />);

    for (const [, label] of MEMBER_MENU_TOGGLES) {
      expect(checkbox(label).checked).toBe(false);
    }
  });

  it.each(MEMBER_MENU_TOGGLES)('%s 만 false 면 "%s" 체크박스만 꺼져 있다', (key, label) => {
    render(<FeatureSettingsForm initial={initialWith(true, { [key]: false })} />);

    const unchecked = screen
      .getAllByRole<HTMLInputElement>('checkbox')
      .filter((box) => !box.checked);
    expect(unchecked).toEqual([checkbox(label)]);
  });

  it('모두 켠 폼이 전송하는 이름은 액션이 읽는 11개와 정확히 같다', () => {
    const { container } = render(<FeatureSettingsForm initial={initialWith(true)} />);

    const names = [...new FormData(container.querySelector('form')!).keys()];
    expect(names.sort()).toEqual(
      [
        'allowProfileImage',
        'allowSignature',
        'exposeInMemberSearch',
        'allowMessages',
        ...MEMBER_MENU_TOGGLES.map(([key]) => key),
      ].sort(),
    );
  });
});
