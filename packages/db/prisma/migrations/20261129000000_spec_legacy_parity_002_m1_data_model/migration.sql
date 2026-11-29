-- SPEC-LEGACY-PARITY-002 M1 — 데이터 모델 (design.md D1·D2·D3)

-- D1: 사이트 포인트 설정 확장 (모두 가산적, 기존 4개 열 유지)
ALTER TABLE "site_point_config"
  ADD COLUMN "pointName" TEXT NOT NULL DEFAULT '포인트',
  ADD COLUMN "maxLevel" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "levelSteps" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "levelIconSet" TEXT NOT NULL DEFAULT 'default',
  ADD COLUMN "actionAmounts" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "actionDayLimits" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "readExceptNotice" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "readAuthorExceptNotice" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "revertDocumentOnDelete" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "revertCommentOnDelete" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "revertUploadOnDelete" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "disableDownload" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "disableReadDocument" BOOLEAN NOT NULL DEFAULT false;

-- D2: 게시판별 금액 6열 nullable. NULL = 사이트 기본값, 0 = 명시적 0점.
-- 기존 행의 0 은 NULL 로 옮긴다(0 이 아닌 값은 그대로).
-- 되돌리기: UPDATE ... SET col = 0 WHERE col IS NULL; ALTER COLUMN col SET DEFAULT 0, SET NOT NULL.
ALTER TABLE "boards"
  ALTER COLUMN "pointPerDocument" DROP NOT NULL,
  ALTER COLUMN "pointPerDocument" DROP DEFAULT,
  ALTER COLUMN "pointPerComment" DROP NOT NULL,
  ALTER COLUMN "pointPerComment" DROP DEFAULT,
  ALTER COLUMN "pointPerVoteUp" DROP NOT NULL,
  ALTER COLUMN "pointPerVoteUp" DROP DEFAULT,
  ALTER COLUMN "pointPerVoteDown" DROP NOT NULL,
  ALTER COLUMN "pointPerVoteDown" DROP DEFAULT,
  ALTER COLUMN "pointPerDownload" DROP NOT NULL,
  ALTER COLUMN "pointPerDownload" DROP DEFAULT,
  ALTER COLUMN "pointPerFileUpload" DROP NOT NULL,
  ALTER COLUMN "pointPerFileUpload" DROP DEFAULT;

UPDATE "boards" SET "pointPerDocument" = NULL WHERE "pointPerDocument" = 0;
UPDATE "boards" SET "pointPerComment" = NULL WHERE "pointPerComment" = 0;
UPDATE "boards" SET "pointPerVoteUp" = NULL WHERE "pointPerVoteUp" = 0;
UPDATE "boards" SET "pointPerVoteDown" = NULL WHERE "pointPerVoteDown" = 0;
UPDATE "boards" SET "pointPerDownload" = NULL WHERE "pointPerDownload" = 0;
UPDATE "boards" SET "pointPerFileUpload" = NULL WHERE "pointPerFileUpload" = 0;

ALTER TABLE "boards" ADD COLUMN "pointOverrides" JSONB NOT NULL DEFAULT '{}';

-- D3: 회원 이용 제한·거부 사유·관리자 메모 (관리자 화면 전용)
ALTER TABLE "users"
  ADD COLUMN "restrictedUntil" DATE,
  ADD COLUMN "restrictionReason" TEXT,
  ADD COLUMN "denyReason" TEXT,
  ADD COLUMN "adminMemo" TEXT;
