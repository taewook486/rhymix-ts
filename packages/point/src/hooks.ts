// SPEC-POINT-001 REQ-POINT-046 · SPEC-LEGACY-PARITY-002 M4: 콘텐츠·인증 흐름이 부르는 포인트 훅.
//
// 금액 해석(게시판 → 사이트 기본값)과 일수 제한은 여기서 한다. 호출자는 게시판 행을 그대로 넘긴다.
// 원장 중복 방지는 (sourceType, sourceId, memberId) 유니크가 맡는다. 회수는 지급 행을 지우지 않고
// `*_REVOKE` 행을 새로 남긴다.
//
// @MX:ANCHOR: 문서·댓글·첨부·추천·로그인·조회·다운로드의 포인트 진입점 (fan_in >= 3).
// @MX:REASON: 호출자마다 금액을 해석하면 NULL(사이트 기본값)과 0 의 구분이 경로별로 갈린다.

import type { Prisma, PrismaClient } from '@prisma/client';
import { getSitePointConfig } from './config';
import { resolveAmount, withinDayLimit, type BoardPointSettings } from './resolve-amount';
import type { PointActionKey, PointSiteConfig, PointSourceTypeValue } from './schemas';
import { PointService } from './service';

type Tx = Prisma.TransactionClient;

interface MemberSignedUpEvent {
  memberId: number;
  signupBonus: number;
}

export interface VoteCastEvent {
  target: 'document' | 'comment';
  /** DocumentVote.id 또는 CommentVoteLog.id */
  voteId: number;
  voterId: number | null;
  authorId: number | null;
  isUp: boolean;
  board: BoardPointSettings | null | undefined;
  targetCreatedAt: Date | null | undefined;
}

export type PointAccess = { allowed: true } | { allowed: false; shortfall: number };

export type RevertKind = 'DOCUMENT' | 'COMMENT' | 'FILE_UPLOAD';

const REVERT_FLAG = {
  DOCUMENT: 'revertDocumentOnDelete',
  COMMENT: 'revertCommentOnDelete',
  FILE_UPLOAD: 'revertUploadOnDelete',
} as const;

function voteKeys(target: VoteCastEvent['target'], isUp: boolean) {
  if (target === 'document') {
    return {
      voter: (isUp ? 'voter' : 'blamer') as PointActionKey,
      voted: (isUp ? 'voted' : 'blamed') as PointActionKey,
      grant: 'VOTE' as PointSourceTypeValue,
      revoke: 'VOTE_REVOKE' as PointSourceTypeValue,
    };
  }
  return {
    voter: (isUp ? 'voter_comment' : 'blamer_comment') as PointActionKey,
    voted: (isUp ? 'voted_comment' : 'blamed_comment') as PointActionKey,
    grant: (isUp ? 'COMMENT_VOTE' : 'COMMENT_BLAME') as PointSourceTypeValue,
    revoke: (isUp ? 'COMMENT_VOTE_REVOKE' : 'COMMENT_BLAME_REVOKE') as PointSourceTypeValue,
  };
}

/** 사이트 시간대의 달력 날짜를 YYYYMMDD 정수로. 해석할 수 없는 시간대면 Asia/Seoul. */
function calendarDay(now: Date, timeZone: string | undefined): number {
  const format = (tz: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  let day: string;
  try {
    day = format(timeZone || 'Asia/Seoul');
  } catch {
    day = format('Asia/Seoul');
  }
  return Number(day.replaceAll('-', ''));
}

/** 첨부가 붙은 대상의 게시판. 아직 어디에도 붙지 않았으면 null → 사이트 기본값. */
async function attachmentBoard(
  db: PrismaClient | Tx,
  target: { documentId?: number | null; commentId?: number | null },
): Promise<BoardPointSettings | null> {
  if (target.documentId != null) {
    const doc = await db.document.findUnique({ where: { id: target.documentId }, select: { board: true } });
    return doc?.board ?? null;
  }
  if (target.commentId != null) {
    const comment = await db.comment.findUnique({ where: { id: target.commentId }, select: { boardId: true } });
    return comment ? db.board.findUnique({ where: { id: comment.boardId } }) : null;
  }
  return null;
}

/** FileAttachment.memberId(문자열) → 회원 번호. 회원이 아니면 null. */
function toMemberId(value: string | null | undefined): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** 해당 원천의 지급 행을 모두 반대 금액의 회수 행으로 상쇄한다. 지급이 없으면 아무것도 하지 않는다. */
async function reverse(
  prisma: PrismaClient,
  grantType: PointSourceTypeValue,
  revokeType: PointSourceTypeValue,
  sourceId: number,
  reason: string,
  tx?: Tx,
): Promise<void> {
  const rows = await (tx ?? prisma).point.findMany({
    where: { sourceType: grantType as never, sourceId },
    select: { memberId: true, amount: true, boardId: true },
  });
  const svc = new PointService(prisma);
  for (const row of rows) {
    if (row.amount === 0) continue;
    // marker: 잔액 0 으로 깎여 0 점이 되어도 회수했다는 행을 남겨, 다시 불려도 회수하지 않는다.
    await svc.apply(
      {
        memberId: row.memberId,
        amount: -row.amount,
        reason,
        sourceType: revokeType,
        sourceId,
        boardId: row.boardId,
        marker: true,
      },
      tx,
    );
  }
}

/**
 * 읽기·다운로드처럼 "행위자 1건 + 글쓴이 보상 1건" 인 지급. 행위자 행이 (원천, 행위자) 당 1번만
 * 생기므로 그 행의 id 를 글쓴이 행의 sourceId 로 써서 행위자마다 글쓴이 보상이 1번이 되게 한다.
 */
async function chargeWithAuthorReward(
  prisma: PrismaClient,
  p: {
    actorId: number;
    actorAmount: number;
    actorType: PointSourceTypeValue;
    authorId: number | null;
    authorAmount: number;
    authorType: PointSourceTypeValue;
    sourceId: number;
    boardId: number | null;
    reason: string;
  },
): Promise<void> {
  const authorAmount = p.authorId != null ? p.authorAmount : 0;
  if (p.actorAmount === 0 && authorAmount === 0) return;

  const svc = new PointService(prisma);
  await prisma.$transaction(async (tx) => {
    const actor = await svc.apply(
      {
        memberId: p.actorId,
        amount: p.actorAmount,
        reason: p.reason,
        sourceType: p.actorType,
        sourceId: p.sourceId,
        boardId: p.boardId,
        marker: true,
      },
      tx,
    );
    if (!actor.applied || authorAmount === 0 || p.authorId == null) return;

    const actorRow = await tx.point.findFirst({
      where: { sourceType: p.actorType as never, sourceId: p.sourceId, memberId: p.actorId },
      select: { id: true },
    });
    if (!actorRow) return;
    await svc.apply(
      {
        memberId: p.authorId,
        amount: authorAmount,
        reason: `${p.reason}.author`,
        sourceType: p.authorType,
        sourceId: actorRow.id,
        boardId: p.boardId,
      },
      tx,
    );
  });
}

/**
 * 비용(음수)을 치를 수 있는지. 이미 치른 원천은 다시 막지 않는다. 비회원의 잔액은 0 으로 본다.
 */
async function checkAffordable(
  prisma: PrismaClient,
  memberId: number | null,
  cost: number,
  paidKey: { sourceType: PointSourceTypeValue; sourceId: number },
): Promise<PointAccess> {
  if (cost >= 0) return { allowed: true };
  let balance = 0;
  if (memberId != null) {
    const paid = await prisma.point.findFirst({
      where: { sourceType: paidKey.sourceType as never, sourceId: paidKey.sourceId, memberId },
      select: { id: true },
    });
    if (paid) return { allowed: true };
    balance = await new PointService(prisma).getBalance(memberId);
  }
  return balance + cost < 0 ? { allowed: false, shortfall: -(balance + cost) } : { allowed: true };
}

export const pointHooks = {
  // REQ-POINT-041 · REQ-MEMB-012/013: 게시글 작성
  async onDocumentCreated(
    prisma: PrismaClient,
    event: { documentId: number; authorId: number; board: BoardPointSettings | null | undefined },
    tx?: Tx,
  ): Promise<void> {
    const config = await getSitePointConfig(prisma);
    await new PointService(prisma).apply(
      {
        memberId: event.authorId,
        amount: resolveAmount('insert_document', event.board, config),
        reason: 'document.create',
        sourceType: 'DOCUMENT',
        sourceId: event.documentId,
        boardId: event.board?.id,
      },
      tx,
    );
  },

  // REQ-POINT-042 · REQ-MEMB-012: 댓글 작성. 일수 제한은 부모 문서의 작성 시각 기준.
  async onCommentCreated(
    prisma: PrismaClient,
    event: {
      commentId: number;
      authorId: number;
      board: BoardPointSettings | null | undefined;
      documentCreatedAt: Date | null | undefined;
    },
    tx?: Tx,
  ): Promise<void> {
    const config = await getSitePointConfig(prisma);
    if (!withinDayLimit('insert_comment', event.documentCreatedAt, config)) return;
    await new PointService(prisma).apply(
      {
        memberId: event.authorId,
        amount: resolveAmount('insert_comment', event.board, config),
        reason: 'comment.create',
        sourceType: 'COMMENT',
        sourceId: event.commentId,
        boardId: event.board?.id,
      },
      tx,
    );
  },

  // REQ-MEMB-012: 첨부 업로드
  async onFileUploaded(
    prisma: PrismaClient,
    attachment: { id: number; memberId: string | null; documentId?: number | null; commentId?: number | null },
    tx?: Tx,
  ): Promise<void> {
    const uploaderId = toMemberId(attachment.memberId);
    if (uploaderId == null) return;
    const board = await attachmentBoard(tx ?? prisma, attachment);
    const config = await getSitePointConfig(prisma);
    await new PointService(prisma).apply(
      {
        memberId: uploaderId,
        amount: resolveAmount('upload_file', board, config),
        reason: 'file.upload',
        sourceType: 'FILE_UPLOAD',
        sourceId: attachment.id,
        boardId: board?.id,
      },
      tx,
    );
  },

  // REQ-POINT-043 · REQ-MEMB-012: 추천·비추천. 추천한 사람과 글쓴이를 각자의 일수 제한으로 판단한다.
  async onVoteCast(prisma: PrismaClient, event: VoteCastEvent, tx?: Tx): Promise<void> {
    // self-vote guard: no points when voter === author
    if (event.voterId != null && event.voterId === event.authorId) return;
    const config = await getSitePointConfig(prisma);
    const keys = voteKeys(event.target, event.isUp);
    const svc = new PointService(prisma);
    const sides = [
      { memberId: event.voterId, action: keys.voter, reason: 'voter' },
      { memberId: event.authorId, action: keys.voted, reason: 'voted' },
    ];
    for (const side of sides) {
      if (side.memberId == null) continue;
      if (!withinDayLimit(side.action as never, event.targetCreatedAt, config)) continue;
      await svc.apply(
        {
          memberId: side.memberId,
          amount: resolveAmount(side.action, event.board, config),
          reason: `${event.target}.${side.action}`,
          sourceType: keys.grant,
          sourceId: event.voteId,
          boardId: event.board?.id,
        },
        tx,
      );
    }
  },

  // 추천 취소·전환: 그 추천으로 지급한 금액을 되돌린다(회수 설정과 무관).
  async onVoteRemoved(
    prisma: PrismaClient,
    event: { target: VoteCastEvent['target']; voteId: number; isUp: boolean },
    tx?: Tx,
  ): Promise<void> {
    const keys = voteKeys(event.target, event.isUp);
    await reverse(prisma, keys.grant, keys.revoke, event.voteId, `${event.target}.vote.removed`, tx);
  },

  // REQ-MEMB-014: 삭제 시 회수. 설정이 꺼져 있으면 아무것도 하지 않는다.
  async onContentDeleted(
    prisma: PrismaClient,
    event: { kind: RevertKind; ids: number[] },
    tx?: Tx,
  ): Promise<void> {
    if (event.ids.length === 0) return;
    const config: PointSiteConfig = await getSitePointConfig(prisma);
    if (!config[REVERT_FLAG[event.kind]]) return;
    for (const id of event.ids) {
      await reverse(prisma, event.kind, `${event.kind}_REVOKE`, id, `${event.kind.toLowerCase()}.delete`, tx);
    }
  },

  // REQ-MEMB-012: 로그인 — 사이트 시간대의 달력 날짜당 1번.
  async onLogin(
    prisma: PrismaClient,
    event: { memberId: number; timeZone?: string; now?: Date },
    tx?: Tx,
  ): Promise<void> {
    const config = await getSitePointConfig(prisma);
    await new PointService(prisma).apply(
      {
        memberId: event.memberId,
        amount: resolveAmount('login_point', null, config),
        reason: 'login',
        sourceType: 'LOGIN',
        sourceId: calendarDay(event.now ?? new Date(), event.timeZone),
      },
      tx,
    );
  },

  // REQ-MEMB-012·015: 문서 읽기. 자기 글은 지급·차감·제한이 없다.
  async onDocumentRead(
    prisma: PrismaClient,
    event: {
      readerId: number | null;
      isAdmin: boolean;
      document: { id: number; authorId: number | null; createdAt: Date | null | undefined; isNotice: boolean };
      board: BoardPointSettings | null | undefined;
    },
  ): Promise<PointAccess> {
    const { document, readerId } = event;
    if (readerId != null && readerId === document.authorId) return { allowed: true };

    const config = await getSitePointConfig(prisma);
    const readerAmount =
      (config.readExceptNotice && document.isNotice) || !withinDayLimit('read_document', document.createdAt, config)
        ? 0
        : resolveAmount('read_document', event.board, config);
    const authorAmount =
      (config.readAuthorExceptNotice && document.isNotice) ||
      !withinDayLimit('read_document_author', document.createdAt, config)
        ? 0
        : resolveAmount('read_document_author', event.board, config);

    if (config.disableReadDocument && !event.isAdmin) {
      const access = await checkAffordable(prisma, readerId, readerAmount, {
        sourceType: 'READ',
        sourceId: document.id,
      });
      if (!access.allowed) return access;
    }

    // 비회원 조회는 지급하지 않는다(새로고침만으로 글쓴이 포인트가 쌓이는 것을 막는다).
    if (readerId != null) {
      await chargeWithAuthorReward(prisma, {
        actorId: readerId,
        actorAmount: readerAmount,
        actorType: 'READ',
        authorId: document.authorId,
        authorAmount,
        authorType: 'READ_AUTHOR',
        sourceId: document.id,
        boardId: event.board?.id ?? null,
        reason: 'document.read',
      });
    }
    return { allowed: true };
  },

  // REQ-MEMB-012·015: 첨부 다운로드. 올린 사람 본인은 지급·차감·제한이 없다.
  async onFileDownload(
    prisma: PrismaClient,
    event: {
      downloaderId: number | null;
      isAdmin: boolean;
      attachment: { id: number; memberId: string | null; documentId?: number | null; commentId?: number | null };
    },
  ): Promise<PointAccess> {
    const { downloaderId, attachment } = event;
    const attachmentId = attachment.id;
    const uploaderId = toMemberId(attachment.memberId);
    if (downloaderId != null && downloaderId === uploaderId) return { allowed: true };

    const board = await attachmentBoard(prisma, attachment);
    const config = await getSitePointConfig(prisma);
    const cost = resolveAmount('download_file', board, config);

    if (config.disableDownload && !event.isAdmin) {
      const access = await checkAffordable(prisma, downloaderId, cost, {
        sourceType: 'DOWNLOAD',
        sourceId: attachmentId,
      });
      if (!access.allowed) return access;
    }

    if (downloaderId != null) {
      await chargeWithAuthorReward(prisma, {
        actorId: downloaderId,
        actorAmount: cost,
        actorType: 'DOWNLOAD',
        authorId: uploaderId,
        authorAmount: resolveAmount('download_file_author', board, config),
        authorType: 'DOWNLOAD_AUTHOR',
        sourceId: attachmentId,
        boardId: board?.id ?? null,
        reason: 'file.download',
      });
    }
    return { allowed: true };
  },

  // REQ-POINT-070: 회원가입 보너스 지급
  async onMemberSignedUp(
    prisma: PrismaClient,
    event: MemberSignedUpEvent,
    tx?: Tx,
  ): Promise<void> {
    if (event.signupBonus <= 0) return;
    const svc = new PointService(prisma);
    await svc.add(
      {
        memberId: event.memberId,
        amount: event.signupBonus,
        reason: 'signup.bonus',
        sourceType: 'SIGNUP',
        sourceId: event.memberId,
      },
      tx,
    );
  },
};
