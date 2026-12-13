-- SPEC-LEGACY-PARITY-002 M4: 포인트 원장 중복 금지 규칙을 회원 단위로 바꾸고 출처 종류를 늘린다.
-- 기존 행은 새 규칙을 어길 수 없다(기존 유니크 (sourceType, sourceId) 가 더 좁다). 데이터는 바꾸지 않는다.

ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'LOGIN';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'READ';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'READ_AUTHOR';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'DOWNLOAD_AUTHOR';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'COMMENT_VOTE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'COMMENT_BLAME';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'DOCUMENT_REVOKE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'COMMENT_REVOKE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'FILE_UPLOAD_REVOKE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'VOTE_REVOKE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'COMMENT_VOTE_REVOKE';
ALTER TYPE "PointSourceType" ADD VALUE IF NOT EXISTS 'COMMENT_BLAME_REVOKE';

-- 기존 규칙은 제약(CONSTRAINT)으로 만들어져 있다. 인덱스로만 만들어진 DB 도 함께 처리한다.
ALTER TABLE "points" DROP CONSTRAINT IF EXISTS "points_sourceType_sourceId_key";
DROP INDEX IF EXISTS "points_sourceType_sourceId_key";

CREATE UNIQUE INDEX "points_sourceType_sourceId_memberId_key" ON "points" ("sourceType", "sourceId", "memberId");
