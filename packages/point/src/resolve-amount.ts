// SPEC-LEGACY-PARITY-002 REQ-MEMB-012·013: 행위별 금액과 일수 제한 해석.
//
// 게시판 값이 있으면 그 값, 없으면(NULL) 사이트 기본값. "0점"(0)과 "설정 안 함"(NULL)은 다르다.

import type { PointActionKey, PointDayLimitKey, PointSiteConfig } from './schemas';

const DAY_MS = 24 * 60 * 60 * 1000;

/** 게시판 행 중 포인트 해석에 쓰는 부분. */
export interface BoardPointSettings {
  id: number;
  pointPerDocument?: number | null;
  pointPerComment?: number | null;
  pointPerVoteUp?: number | null;
  pointPerVoteDown?: number | null;
  pointPerDownload?: number | null;
  pointPerFileUpload?: number | null;
  /** 전용 열이 없는 행위의 게시판별 금액: { [행위 키]: 금액 } */
  pointOverrides?: unknown;
}

// 전용 열이 있는 행위. pointPerVoteUp/Down 은 "문서가 추천/비추천 받을 때 글쓴이" 금액이다.
const BOARD_COLUMN: Partial<Record<PointActionKey, keyof BoardPointSettings>> = {
  insert_document: 'pointPerDocument',
  insert_comment: 'pointPerComment',
  voted: 'pointPerVoteUp',
  blamed: 'pointPerVoteDown',
  download_file: 'pointPerDownload',
  upload_file: 'pointPerFileUpload',
};

/** 행위 금액(부호 있음). 우선순위: 게시판 전용 열 → 게시판 pointOverrides → 사이트 기본값. */
export function resolveAmount(
  action: PointActionKey,
  board: BoardPointSettings | null | undefined,
  config: PointSiteConfig,
): number {
  if (board) {
    const column = BOARD_COLUMN[action];
    const fromColumn = column ? board[column] : undefined;
    if (typeof fromColumn === 'number') return fromColumn;

    const overrides = board.pointOverrides as Record<string, unknown> | null | undefined;
    const override = overrides?.[action];
    if (typeof override === 'number' && Number.isInteger(override)) return override;
  }
  return config.actionAmounts[action] ?? 0;
}

/**
 * 대상(글·댓글)이 일수 제한 안인지. 0 = 제한 없음. 달력 날짜가 아니라 24시간 단위이며,
 * 정확히 N×24시간이 지난 대상은 아직 지급 대상이다 (design.md D8).
 */
export function withinDayLimit(
  key: PointDayLimitKey,
  targetCreatedAt: Date | null | undefined,
  config: PointSiteConfig,
  now: Date = new Date(),
): boolean {
  const limit = config.actionDayLimits[key] ?? 0;
  if (limit <= 0 || !targetCreatedAt) return true;
  return now.getTime() - targetCreatedAt.getTime() <= limit * DAY_MS;
}
