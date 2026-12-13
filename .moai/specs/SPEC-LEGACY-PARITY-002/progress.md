# SPEC-LEGACY-PARITY-002 — progress

> Tier L · 5 artifacts (spec / plan / acceptance / design / research).
> 섹션 구조는 spec-frontmatter-schema.md § progress.md Section Map 을 따른다.

## §E.1 Plan-phase Audit-Ready Signal

- plan_complete_at: 2026-11-28
- plan_status: audit-ready
- plan-audit verdict: 1회차 FAIL 0.76(`.moai/reports/plan-audit/SPEC-LEGACY-PARITY-002-review-1.md`, 결함 D1~D21)
  → v0.2.0 개정. 2회차 FAIL 0.89(`SPEC-LEGACY-PARITY-002-review-2.md`, 차단 결함 D2-1 1건)
  → v0.2.1 개정 완료(감사 대상 열 형식 확정 외), 3회차 감사 대기
- 열린 결정: 없음. 1회차의 [NEEDS CLARIFICATION] 2건은 2026-11-28 사용자 결정으로 해소했다
  (게시판 포인트 0 → NULL = 사이트 기본값, 기능 토글은 저장까지 이 SPEC·숨김/거부는 008). 스크랩·저장함·
  작성 글·작성 댓글은 범위 안(008 구현)으로 결정되었다. 로그인 실패 응답 단일 유지(사유는 관리자 화면만)는
  2026-11-28 사용자 확인으로 확정, 감사 대상 열 형식은 2026-11-28 오케스트레이터 결정이다.
- 요구사항 23건 · 수용 기준 23건(1:1).

## §E.2 Run-phase Evidence

### M7 회원 기능 토글

설정 키 (`SiteSetting`, 값은 모두 JSON boolean, 기본값 켜짐):

| 레거시 이름 | 저장 키 |
|---|---|
| `scrapped_documents` | `member.feature.scrappedDocuments` |
| `saved_documents` | `member.feature.savedDocuments` |
| `my_documents` | `member.feature.myDocuments` |
| `my_comments` | `member.feature.myComments` |
| `active_logins` | `member.feature.activeLogins` |
| `auth_log` | `member.feature.authLog` |
| `nickname_log` | `member.feature.nicknameLog` |

`SPEC-LEGACY-PARITY-008` 에 넘기는 메모:

- `SiteSetting` 은 `(siteId, key)` 마다 한 행이다. 행이 없으면 켜짐이다.
- `admin.settings.getFeature` 는 관리자 전용(`protectedAdminProcedure`)이라 방문자 화면에서는 쓸 수 없다. 방문자
  화면은 `SiteSetting` 을 직접 읽고, 행이 없을 때의 기본값 `true` 도 직접 적용해야 한다(같은 방식의 기존 코드:
  `server/api/routers/content/message.ts` 의 `isMessagingEnabled`).

변경 내용 (커밋 `4dcf95f`):

- 이전: 기능 설정 탭은 토글 4개만 보여 주고 Server Action 은 4개 키만 보냈다. 라우터 입력 스키마가 빠진 7개
  키를 `true` 로 채워서, 저장할 때마다 7개가 모두 `true` 로 덮였다.
- 이후: 폼에 토글 7개를 추가했고, Server Action 은 11개 키를 모두 보낸다.

**AC-MEMB-010 판정: 충족 (작성 레인 확인, 독립 감사 전)**

근거 (`4dcf95f` 와 같은 코드에서 작성 레인이 측정):

- `pnpm exec vitest run apps/web/app/admin/members/settings apps/web/server/api/routers/admin/settings.test.ts apps/web/server/api/routers/admin/settings.default.test.ts`
  → 5 files, 83 passed
- 브라우저 확인 (Playwright, dev DB 포트 5444):
  - 한 번도 저장하지 않은 상태에서 토글 7개가 모두 켜짐
  - 7개를 모두 끄고 저장한 뒤 새로고침하면 7개 모두 꺼짐, DB 값 7개 모두 `false`
  - `작성 글` 만 다시 켜고 저장하면 7개 중 그 키만 `true` 로 읽힘
  - 기존 토글 4개는 값이 그대로 유지됨
  - 콘솔 오류 0건
- 브라우저 확인이 만든 11개 행(테스트 데이터)은 확인 뒤 삭제했다(확인 전과 삭제 뒤 모두 0행).
- 토글에 따른 방문자 쪽 숨김은 이 기준에 포함되지 않는다(`SPEC-LEGACY-PARITY-008`).

## §E.3 Run-phase Audit-Ready Signal

_<pending run-phase>_

## §E.4 Sync-phase Audit-Ready Signal

_<pending sync-phase>_
