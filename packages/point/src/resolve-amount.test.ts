// SPEC-LEGACY-PARITY-002 REQ-MEMB-013 (AC-MEMB-013) · REQ-MEMB-012 일수 제한.
import { describe, it, expect } from 'vitest';
import { resolveAmount, withinDayLimit } from './resolve-amount';
import { PointSiteConfigSchema } from './schemas';

const config = PointSiteConfigSchema.parse({
  actionAmounts: { insert_document: 10, voted_comment: 2 },
  actionDayLimits: { insert_comment: 30 },
});

describe('resolveAmount (AC-MEMB-013)', () => {
  it('게시판 값이 NULL 이면 사이트 기본값', () => {
    expect(resolveAmount('insert_document', { id: 1, pointPerDocument: null }, config)).toBe(10);
  });
  it('게시판 값 0 은 0 점', () => {
    expect(resolveAmount('insert_document', { id: 2, pointPerDocument: 0 }, config)).toBe(0);
  });
  it('게시판 값이 양수면 그 값', () => {
    expect(resolveAmount('insert_document', { id: 3, pointPerDocument: 50 }, config)).toBe(50);
  });
  it('값을 지우면(NULL) 다시 사이트 기본값', () => {
    const board = { id: 3, pointPerDocument: 50 as number | null };
    board.pointPerDocument = null;
    expect(resolveAmount('insert_document', board, config)).toBe(10);
  });
  it('전용 열이 없는 행위는 게시판 pointOverrides, 없으면 사이트 기본값', () => {
    expect(resolveAmount('voted_comment', { id: 3, pointOverrides: { voted_comment: 5 } }, config)).toBe(5);
    expect(resolveAmount('voted_comment', { id: 1, pointOverrides: {} }, config)).toBe(2);
    expect(resolveAmount('voted_comment', null, config)).toBe(2);
  });
});

describe('withinDayLimit (design.md D8)', () => {
  const now = new Date('2026-12-12T00:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms);
  const DAY = 86_400_000;

  it('정확히 30×24시간은 아직 대상이고 1분 지나면 아니다', () => {
    expect(withinDayLimit('insert_comment', ago(30 * DAY), config, now)).toBe(true);
    expect(withinDayLimit('insert_comment', ago(30 * DAY + 60_000), config, now)).toBe(false);
  });
  it('제한 0 은 언제나 대상', () => {
    expect(withinDayLimit('voter', ago(1000 * DAY), config, now)).toBe(true);
  });
});
