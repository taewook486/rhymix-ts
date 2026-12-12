import { z } from 'zod';

// SPEC-LEGACY-PARITY-002 REQ-MEMB-012: 레거시 point.controller 의 행위 키(design.md D1).
// 금액 16종 — 행위자/작성자 구분은 키 이름(`*_author`, voted·blamed)으로 한다.
export const POINT_ACTION_KEYS = [
  'login_point',
  'insert_document',
  'insert_comment',
  'upload_file',
  'download_file',
  'download_file_author',
  'read_document',
  'read_document_author',
  'voter',
  'voted',
  'blamer',
  'blamed',
  'voter_comment',
  'voted_comment',
  'blamer_comment',
  'blamed_comment',
] as const;

// 일수 제한 11종. 0 = 제한 없음.
export const POINT_DAY_LIMIT_KEYS = [
  'insert_comment',
  'read_document',
  'read_document_author',
  'voter',
  'voted',
  'blamer',
  'blamed',
  'voter_comment',
  'voted_comment',
  'blamer_comment',
  'blamed_comment',
] as const;

export type PointActionKey = (typeof POINT_ACTION_KEYS)[number];
export type PointDayLimitKey = (typeof POINT_DAY_LIMIT_KEYS)[number];

// 키가 빠진 저장값은 0 으로 채운다. 알 수 없는 키는 버린다.
const zeroFilled = <K extends string>(keys: readonly K[], min?: number) =>
  z.object(
    Object.fromEntries(
      keys.map((k) => [k, (min === undefined ? z.number().int() : z.number().int().min(min)).default(0)]),
    ) as Record<K, z.ZodDefault<z.ZodNumber>>,
  );

export const PointActionAmountsSchema = zeroFilled(POINT_ACTION_KEYS);
export const PointDayLimitsSchema = zeroFilled(POINT_DAY_LIMIT_KEYS, 0);

export const PointSiteConfigSchema = z.object({
  signupBonus: z.number().int().min(0).default(0),
  clampToZero: z.boolean().default(true),
  allowNegativeBalance: z.boolean().default(false),
  defaultLevel: z.number().int().min(1).default(1),
  // REQ-MEMB-011
  pointName: z.string().trim().min(1).max(50).default('포인트'),
  maxLevel: z.number().int().min(1).max(1000).default(30),
  // 레벨 n 의 기준점 = levelSteps[n-1]. 비어 있으면 모든 잔액이 레벨 1.
  levelSteps: z.array(z.number().int().min(0)).max(1000).default([]),
  levelIconSet: z.string().trim().min(1).max(50).default('default'),
  // REQ-MEMB-012
  actionAmounts: PointActionAmountsSchema.default({}),
  actionDayLimits: PointDayLimitsSchema.default({}),
  readExceptNotice: z.boolean().default(false),
  readAuthorExceptNotice: z.boolean().default(false),
  // REQ-MEMB-014
  revertDocumentOnDelete: z.boolean().default(false),
  revertCommentOnDelete: z.boolean().default(false),
  revertUploadOnDelete: z.boolean().default(false),
  // REQ-MEMB-015
  disableDownload: z.boolean().default(false),
  disableReadDocument: z.boolean().default(false),
});

export type PointSiteConfig = z.infer<typeof PointSiteConfigSchema>;

// Prisma enum PointSourceType 과 같은 목록이어야 한다. `*_REVOKE` 는 회수 행(지급 행은 지우지 않는다).
export const POINT_SOURCE_TYPES = [
  'DOCUMENT',
  'COMMENT',
  'VOTE',
  'DOWNLOAD',
  'FILE_UPLOAD',
  'SIGNUP',
  'MANUAL',
  'SYSTEM',
  'PURCHASE',
  'REFERRAL',
  'LOGIN',
  'READ',
  'READ_AUTHOR',
  'DOWNLOAD_AUTHOR',
  'COMMENT_VOTE',
  'COMMENT_BLAME',
  'DOCUMENT_REVOKE',
  'COMMENT_REVOKE',
  'FILE_UPLOAD_REVOKE',
  'VOTE_REVOKE',
  'COMMENT_VOTE_REVOKE',
  'COMMENT_BLAME_REVOKE',
] as const;

export type PointSourceTypeValue = (typeof POINT_SOURCE_TYPES)[number];

export const PointAddInputSchema = z.object({
  memberId: z.number().int().positive(),
  amount: z.number().int(),
  reason: z.string().max(200),
  sourceType: z.enum(POINT_SOURCE_TYPES),
  sourceId: z.number().int().positive().optional(),
  boardId: z.number().int().positive().optional(),
});

export type PointAddInput = z.infer<typeof PointAddInputSchema>;

export const PointHistoryQuerySchema = z.object({
  memberId: z.number().int().positive(),
  cursor: z.string().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  sourceType: z.enum(POINT_SOURCE_TYPES).optional(),
});

export type PointHistoryQuery = z.infer<typeof PointHistoryQuerySchema>;
