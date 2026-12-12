// @vitest-environment jsdom
/**
 * 회원 포인트 관리 화면 — SPEC-LEGACY-PARITY-002 AC-MEMB-011 (포인트 이름 표기).
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

vi.mock('@rhymix-ts/db', () => ({
  prisma: {
    user: { findUnique: vi.fn().mockResolvedValue({ id: 2, nickName: '회원일', pointBalance: 500 }) },
    sitePointConfig: { findUnique: vi.fn().mockResolvedValue({ pointName: '코인' }) },
  },
}));
vi.mock('@rhymix-ts/point', () => ({
  PointService: class {
    getHistory = vi.fn().mockResolvedValue({ items: [] });
  },
}));
vi.mock('next/navigation', () => ({ notFound: vi.fn() }));
vi.mock('./PointAdjustForm', () => ({ PointAdjustForm: () => null }));

import Page from './page';

describe('MemberPointsPage', () => {
  it('잔액에 저장한 포인트 이름을 붙인다', async () => {
    const { container } = render((await Page({ params: Promise.resolve({ id: '2' }) })) as React.ReactElement);
    expect(container.textContent).toContain('500 코인');
  });
});
