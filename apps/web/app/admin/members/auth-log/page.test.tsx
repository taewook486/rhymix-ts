// @vitest-environment jsdom
/**
 * 인증 로그 화면 테스트 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-008·009, AC-MEMB-008·009).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

const mockList = vi.fn();

vi.mock('@/lib/trpc/server', () => ({
  getServerCaller: vi.fn().mockResolvedValue({
    admin: {
      authLog: { list: (...args: unknown[]) => mockList(...args), purge: vi.fn() },
      user: { nicknameLog: { purge: vi.fn() } },
    },
  }),
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

const sample = {
  total: 3,
  page: 1,
  pageSize: 50,
  minPurgeDays: 1,
  items: [
    {
      id: 3,
      ip: '203.0.113.9',
      identifier: 'member1',
      result: 'INVALID_CREDENTIALS',
      createdAt: new Date('2026-12-01T00:03:00Z'),
      member: { id: 7, loginId: 'member1', nickName: '멤버원' },
    },
    {
      id: 2,
      ip: '203.0.113.9',
      identifier: 'ghost',
      result: 'INVALID_CREDENTIALS',
      createdAt: new Date('2026-12-01T00:02:00Z'),
      member: null,
    },
    {
      id: 1,
      ip: '::1',
      identifier: 'member1',
      result: 'SUCCESS',
      createdAt: new Date('2026-12-01T00:01:00Z'),
      member: { id: 7, loginId: 'member1', nickName: '멤버원' },
    },
  ],
};

async function renderPage(searchParams: Record<string, string> = {}) {
  const { default: Page } = await import('./page');
  const el = await Page({ searchParams: Promise.resolve(searchParams) });
  return render(el as React.ReactElement);
}

describe('AdminAuthLogPage (AC-MEMB-008)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue(sample);
  });

  it('각 행에 시각·IP·식별자·결과·일치 회원을 보여 주고, 일치 회원은 상세 화면으로 연결한다', async () => {
    const { getAllByText, getByText, container } = await renderPage();

    expect(getByText('총 3건')).toBeTruthy();
    expect(getAllByText('203.0.113.9').length).toBe(2);
    expect(getByText('ghost')).toBeTruthy();
    // 선택지(<option>)에도 같은 글자가 있으므로 결과 배지는 표 안에서만 센다.
    const badges = Array.from(container.querySelectorAll('tbody span.rounded-full')).map((s) => s.textContent);
    expect(badges).toEqual(['실패 (INVALID_CREDENTIALS)', '실패 (INVALID_CREDENTIALS)', '성공']);
    expect(getByText('일치 회원 없음')).toBeTruthy();

    const memberLinks = Array.from(container.querySelectorAll('a[href="/admin/members/7"]'));
    expect(memberLinks.length).toBe(2);
    expect(memberLinks[0]?.textContent).toBe('member1 (멤버원)');
  });

  it('쿼리의 결과 유형·검색 대상·검색어·페이지를 라우터 입력으로 넘긴다', async () => {
    await renderPage({ result: 'INVALID_CREDENTIALS', field: 'nickName', search: '멤버', page: '2' });
    expect(mockList).toHaveBeenCalledWith({
      page: 2,
      pageSize: 50,
      searchField: 'nickName',
      search: '멤버',
      result: 'INVALID_CREDENTIALS',
    });
  });

  it('알 수 없는 결과 유형·검색 대상·페이지 값은 무시하고 기본값으로 조회한다', async () => {
    await renderPage({ result: 'HACKED', field: 'password', page: '-3' });
    expect(mockList).toHaveBeenCalledWith({ page: 1, pageSize: 50, searchField: 'all' });
  });

  it('결과 유형 선택지에 4종과 전체가 있고, 선택한 값이 유지된다', async () => {
    const { container } = await renderPage({ result: 'RATE_LIMITED' });
    const select = container.querySelector('select[name="result"]') as HTMLSelectElement;
    const values = Array.from(select.options).map((o) => o.value);
    expect(values).toEqual(['', 'SUCCESS', 'INVALID_CREDENTIALS', 'STATUS_BLOCKED', 'RATE_LIMITED']);
    expect(select.value).toBe('RATE_LIMITED');
  });

  it('기록이 없으면 안내 문구를 보인다', async () => {
    mockList.mockResolvedValue({ ...sample, total: 0, items: [] });
    const { getByText } = await renderPage();
    expect(getByText('기록이 없습니다.')).toBeTruthy();
  });

  it('페이지가 여러 개면 현재 검색 조건을 유지한 페이지 링크를 만든다', async () => {
    mockList.mockResolvedValue({ ...sample, total: 120 });
    const { container } = await renderPage({ result: 'SUCCESS', search: 'admin' });
    const hrefs = Array.from(container.querySelectorAll('a'))
      .map((a) => a.getAttribute('href'))
      .filter((h): h is string => !!h && h.startsWith('?'));
    expect(hrefs).toEqual([
      '?search=admin&result=SUCCESS&page=1',
      '?search=admin&result=SUCCESS&page=2',
      '?search=admin&result=SUCCESS&page=3',
    ]);
  });
});

describe('회원 검색 상한 안내', () => {
  const NOTICE = '일치 회원이 많아 일부만 검색했습니다';

  it('truncated 면 안내를 보인다', async () => {
    mockList.mockResolvedValue({ ...sample, truncated: true });
    const { queryByText } = await renderPage({ search: 'm' });
    expect(queryByText(NOTICE, { exact: false })).not.toBeNull();
  });

  it('truncated 가 아니면 안내가 없다', async () => {
    mockList.mockResolvedValue({ ...sample, truncated: false });
    const { queryByText } = await renderPage({ search: 'm' });
    expect(queryByText(NOTICE, { exact: false })).toBeNull();
  });
});

describe('기간 삭제 폼 (AC-MEMB-009)', () => {
  it('서버가 알려 준 최소 일수를 입력 안내로 보여 준다', async () => {
    mockList.mockResolvedValue({ ...sample, minPurgeDays: 2 });
    const { container, getByText } = await renderPage();
    const input = container.querySelector('input[name="days"]') as HTMLInputElement;
    expect(input.min).toBe('2');
    expect(getByText('(최소 2일)')).toBeTruthy();
  });
});
