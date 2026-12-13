/**
 * 기능 설정 Server Action 테스트 — SPEC-LEGACY-PARITY-002 M7 (REQ-MEMB-010, AC-MEMB-010).
 *
 * 라우터 입력 스키마는 빠진 키를 true 로 채우므로, 액션이 키를 하나라도 빠뜨리면 저장할 때마다
 * 그 토글이 조용히 켜진다. 그래서 프로시저에 넘기는 11개 키 전체를 toEqual 로 고정한다.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockUpdateFeature = vi.fn();
const mockRevalidate = vi.fn();

vi.mock('@/lib/trpc/server', () => ({
  getServerCaller: vi.fn().mockResolvedValue({
    admin: { settings: { updateFeature: (...a: unknown[]) => mockUpdateFeature(...a) } },
  }),
}));

vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => mockRevalidate(...a) }));

const EXISTING_KEYS = [
  'allowProfileImage',
  'allowSignature',
  'exposeInMemberSearch',
  'allowMessages',
] as const;

const MEMBER_MENU_KEYS = [
  'scrappedDocuments',
  'savedDocuments',
  'myDocuments',
  'myComments',
  'activeLogins',
  'authLog',
  'nicknameLog',
] as const;

const ALL_KEYS = [...EXISTING_KEYS, ...MEMBER_MENU_KEYS];

/** 켜진 체크박스만 'on' 으로 전송되는 브라우저 동작을 그대로 만든다. */
async function submit(checked: readonly string[]) {
  const fd = new FormData();
  for (const key of checked) fd.set(key, 'on');
  const { updateFeatureSettingsAction } = await import('./actions');
  return updateFeatureSettingsAction(null, fd);
}

function expectedInput(checked: readonly string[]) {
  return Object.fromEntries(ALL_KEYS.map((key) => [key, checked.includes(key)]));
}

function sentInput() {
  expect(mockUpdateFeature).toHaveBeenCalledTimes(1);
  return mockUpdateFeature.mock.calls[0]![0];
}

describe('updateFeatureSettingsAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('기존 4개만 켜고 회원 메뉴 7개를 모두 끄면 7개 키를 false 로 넘긴다', async () => {
    const res = await submit(EXISTING_KEYS);

    expect(res).toEqual({});
    expect(sentInput()).toEqual(expectedInput(EXISTING_KEYS));
    expect(mockRevalidate).toHaveBeenCalledWith('/admin/members/settings');
  });

  it.each(MEMBER_MENU_KEYS)('%s 체크박스만 켜면 그 키만 true 다', async (key) => {
    await submit([key]);

    expect(sentInput()).toEqual(expectedInput([key]));
  });

  it('11개를 모두 켜면 모두 true 로 넘긴다', async () => {
    await submit(ALL_KEYS);

    expect(sentInput()).toEqual(expectedInput(ALL_KEYS));
  });
});
