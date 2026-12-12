# lgp-002-m4-prep2 — SPEC-LEGACY-PARITY-002 M4(포인트 엔진) 사전 준비 (읽기 전용)

- 요청: moai → moai3 (cross-session message). 기준 HEAD `117db70` (M2 커밋). 작업 트리는 moai2 가 수정 중이므로 근거로 쓰지 않았다.
- 수행 범위: `git show 117db70:<path>`, `git grep <pattern> 117db70` 만 사용. 코드 수정·git 쓰기·앱/dev 서버 기동·전체 테스트·DB 질의 없음.
- 이 기록의 명령 출력은 실행 결과를 옮긴 것이다. 줄 수가 많은 출력은 `발췌` 로 표시했다.
- 주의: §0 의 명령 줄은 실행한 명령을 읽기 쉽게 줄여 적은 것이다(예: `git grep` 의 `-- ':!…'` 제외 목록 일부 생략, 출력 일부 `...` 축약). 원문 출력은 같은 명령을 다시 실행하면 확인된다. 축약·재구성한 부분은 위 표시로 구분한다.

---

## 0. 실행 명령과 실제 출력 (근거)

```
$ git rev-parse --short 117db70
117db70
$ git log --oneline -1 117db70
117db70 feat(SPEC-LEGACY-PARITY-002): M2 관리자 회원 상세·수정 화면
$ git show 117db70:.moai/specs/SPEC-LEGACY-PARITY-002/plan.md | sed -n '55,80p'
  (발췌) M4 — ### M4 — 포인트 엔진: 레벨·행위별 지급·게시판별 덮어쓰기·회수·제한 (Priority Medium)
- 대상 REQ: REQ-MEMB-011(계산), 012, 013(해석), 014, 015
- 파일: packages/point/src/service.ts, packages/point/src/hooks.ts, packages/document/src/document.ts,
  packages/document/src/vote.ts, packages/comment/src/service.ts, packages/file/src/attachment.ts,
  apps/web/app/api/files/[id]/download/route.ts, apps/web/app/api/files/by-key/[key]/download/route.ts,
  packages/auth/src/login.ts
$ git show 117db70:.moai/specs/SPEC-LEGACY-PARITY-002/acceptance.md | grep -n "^## AC-MEMB-01[1-5]"
117:## AC-MEMB-011 — 포인트 이름과 레벨 (REQ-MEMB-011)
127:## AC-MEMB-012 — 행위별 기본 포인트 지급 (REQ-MEMB-012)
160:## AC-MEMB-013 — 게시판별 덮어쓰기 (REQ-MEMB-013)
184:## AC-MEMB-014 — 삭제 시 회수 (REQ-MEMB-014)
193:## AC-MEMB-015 — 포인트 부족 시 제한 (REQ-MEMB-015)
$ git grep -n "pointHooks\." 117db70 -- '*.ts' '*.tsx' ':!*.test.ts' ':!*.test.tsx'
117db70:packages/auth/src/signup.ts:474:      await pointHooks.onMemberSignedUp(ctx.prisma, {
117db70:packages/comment/src/service.ts:126:      await pointHooks.onCommentCreated(ctx.prisma, {
117db70:packages/document/src/document.ts:323:        await pointHooks.onDocumentCreated(ctx.prisma, {
117db70:packages/document/src/document.ts:360:    await pointHooks.onDocumentCreated(ctx.prisma, {
$ git grep -n "onVoteCast\|onUpload\|onDownload\|onLogin\|onDelete\|onRead" 117db70 -- '*.ts' '*.tsx' ':!*.test.ts'
117db70:packages/point/src/hooks.ts:84:  async onVoteCast(          # 정의만 존재, 호출 0건
$ git show 117db70:packages/point/src/hooks.ts | grep -n "async on"
38:  async onDocumentCreated(
61:  async onCommentCreated(
84:  async onVoteCast(
108:  async onMemberSignedUp(
$ git grep -n "getLevel(" 117db70 -- '*.ts' ':!*.test.ts'
117db70:packages/point/src/service.ts:173:  async getLevel(_memberId: number): Promise<...> {   # 정의만, 호출 0건
$ git grep -n "Phase 3 stub" 117db70 -- packages/point/src/service.ts
117db70:packages/point/src/service.ts:172:  // REQ-POINT-007 (Phase 3 stub — 항상 level 1 반환)
$ git grep -n "pointPer\|pointOverrides" 117db70 -- ':!*.test.ts' ':!*.spec.ts' ':!*__fixtures__*' ':!.moai/*' ':!.claude/*' ':!*.md' ':!packages/db/prisma/migrations/*'
  (발췌, 전부) packages/comment/src/service.ts:125,130 · packages/db/prisma/schema.prisma:813-818,821 ·
  packages/document/src/document.ts:322,327,359,364 · packages/point/src/hooks.ts:12,19,27,28,43,45,66,68,91
  → apps/web 에서 pointPer* / pointOverrides 를 쓰는 곳 없음 (관리자 쓰기 경로 0건 재확인)
$ git show 117db70:packages/point/src/schemas.ts  (발췌)
  POINT_ACTION_KEYS = ['login_point','insert_document','insert_comment','upload_file','download_file',
    'download_file_author','read_document','read_document_author','voter','voted','blamer','blamed',
    'voter_comment','voted_comment', ...]
  POINT_DAY_LIMIT_KEYS = ['insert_comment','read_document','read_document_author','voter','voted',
    'blamer','blamed','voter_comment','voted_comment','blamer_comment','blamed_comment']
$ git show 117db70:packages/point/src/index.ts | grep -n "PointInsufficientError\|PointDuplicateSourceError\|pointHooks"
  PointInsufficientError, PointDuplicateSourceError (errors 재수출), pointHooks (hooks 재수출)
$ git show 117db70:packages/point/src/service.ts | grep -n "async [a-zA-Z]*("
  26 add · 77 subtract · 131 getBalance · 141 getHistory · 173 getLevel · 178 recompute
$ git show 117db70:packages/comment/src/service.ts | sed -n '81,84p'
  const doc = await ctx.prisma.document.findUniqueOrThrow({ where: { id: parsed.documentId }, include: { board: true } })
$ git show 117db70:packages/db/prisma/schema.prisma | sed -n '813,821p'
  pointPerDocument Int? / pointPerComment Int? / pointPerVoteUp Int? / pointPerVoteDown Int? /
  pointPerDownload Int? / pointPerFileUpload Int? / pointOverrides Json @default("{}")
$ git show 117db70:packages/auth/src/login.ts | grep -n "loginAttempt.create\|failClosed(ctx\|DEFAULT_SITE_TIMEZONE =\|pointHooks"
  (발췌) 81 DEFAULT_SITE_TIMEZONE = 'Asia/Seoul'
  288/301/310/325/334  return await failClosed(ctx, ip, identifier, userAgent);   ← 호출처 5곳
  363  await tx.loginAttempt.create({            (SUCCESS, 트랜잭션 338~363)
  416  async function failClosed(
  423  await tx.loginAttempt.create({ result: 'INVALID_CREDENTIALS' ...)
  (pointHooks import 없음 — login.ts 는 포인트 훅을 호출하지 않는다)
$ git grep -n "nicknameChangeLog" 117db70 -- ':!*.test.ts' ':!*.md'
  apps/web/server/api/routers/admin/user.ts:561   await tx.nicknameChangeLog.create({   (updateNickname, 510 프로시저)
  apps/web/server/api/routers/admin/user.ts:758   await tx.nicknameChangeLog.create({   (updateProfile, 603 프로시저)
$ git grep -n "pointHooks\|PointService" 117db70 -- apps/web/app/api/files
  (출력 없음) → 다운로드 라우트 2개에는 포인트 코드가 없다
$ git grep -n "export async function \(deleteDocument\|deleteComment\|deleteAttachment\)" 117db70
  packages/document/src/document.ts:525 deleteDocument
  packages/comment/src/service.ts:294 deleteComment
  packages/file/src/attachment.ts:235 deleteAttachment
  (세 함수 본문 어디에도 pointHooks/PointService 호출 없음)
$ git show 117db70:apps/web/app/api/files/[id]/download/route.ts | sed -n '37,38p'
  if (!(await canReadAttachment(attachment, await getAccessSession()))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
```

---

## 1. 이전 보고(b1ca8a0 기준) → 117db70 재확인 결과

| 항목 | b1ca8a0 주장 | 117db70 실측 | 판정 |
|---|---|---|---|
| 포인트 훅 호출처 4곳 (document 323·360, comment 126, signup 474) | 동일 | 동일 | 유효 |
| `onVoteCast` 호출 0 (hooks.ts:84) | 0건 | 0건 | 유효 |
| 업로드·다운로드 훅 | 함수 없음 | 함수 없음 (hooks.ts 에 `async on` 4개뿐) | 유효 |
| `getLevel` 자리표시자 | service.ts:172-175, 호출 0 | 주석 172, 함수 173, 호출 0 | 유효 (줄 번호 1 이동) |
| `board.pointPer*` 읽기 지점 | document 322/327/359/364, comment 125/130 | 동일 | 유효 |
| `board.pointPer*` 관리자 쓰기 | 없음 | 없음 (apps/web 0건) | 유효 |
| `comment/service.ts` 의 `doc.board` 로드 | include 83행 | include 83행 (`findUniqueOrThrow`, 81행) | 유효 |
| 로그인 SUCCESS 행 | login.ts:308 | **login.ts:363** (트랜잭션 338~363) | 줄 이동 (+55) |
| `failClosed` 호출처 | 4곳 (248·261·270·279) | **5곳** (288·301·310·325·334) | **변경됨** — 개수 갱신 |
| `failClosed` 정의·INSERT | 361 / 368 | **416 / 423** | 줄 이동 (+55) |
| 닉네임 변경 기록 쓰기 | `user.ts:361` 1곳 | **`user.ts:561` (updateNickname) + `user.ts:758` (updateProfile, 603 프로시저)** 2곳 | **변경됨** — M2 가 `updateProfile` 을 추가해 두 경로가 모두 기록한다. "닉네임 변경 경로 1곳" 주장은 폐기 |
| 회원 본인 닉네임 변경 경로 없음 | 없음 | 두 프로시저 모두 `protectedAdminProcedure` (관리자 경로). 본인 셀프 경로는 이번에 확인하지 않음 | 관리자 경로 기준으로만 유효 |

---

## 2. M4 대상 AC 별 테스트 시나리오 초안

표기: 입력 → 기대값 → 검증 대상 파일:줄 (117db70 기준). "현재" 는 117db70 코드의 동작이다.

### AC-MEMB-011 — 포인트 이름과 레벨 (REQ-MEMB-011)

| # | 입력 | 기대값 | 대상 |
|---|---|---|---|
| 011-a | 이름 "코인", 최대 레벨 3, 기준점 [0,100,500]; 잔액 0 / 99 / 100 / 499 / 500 / 600 | 레벨 1 / 1 / 2 / 2 / 3 / 3 | `packages/point/src/service.ts:173` getLevel (신규 계산 필요) |
| 011-b | 위 설정에서 최대 레벨 2 로 변경, 잔액 600 | 레벨 2 | 〃 (최대 레벨 clamp) |
| 011-c | 기준점 빈 배열, 임의 잔액 | 모두 레벨 1 | 〃 |
| 011-d | 표시 위치 | "코인" 표기 | 표시 컴포넌트 — 위치 미확인 |

- 현재 `getLevel(_memberId)` 는 잔액을 받지 않는다(시그니처 1인자, 항상 `{ level: 1, ... }`). 잔액 조회는 `getBalance` (service.ts:131) 가 있으므로 구현 시 시그니처 변경이 필요하다.
- 검증 명령(AC 문서): `git grep -n "Phase 3 stub" <HEAD> -- packages/point/src/service.ts` → 현재 1건 (service.ts:172). 구현 후 0건이 되어야 한다.
- 테스트 파일: `packages/point/src/service.test.ts` 존재. AC 가 쓰는 `level.test.ts` 는 117db70 에 없다(신규 또는 service.test.ts 추가).
- 설정 필드(레벨 이름·최대 레벨·기준점)가 `PointSiteConfigSchema` 에 있는지는 **미확인** (schemas.ts 전체를 읽지 않았다).

### AC-MEMB-012 — 행위별 기본 포인트 지급 (REQ-MEMB-012)

공통: 사이트 시간대 `Asia/Seoul` (login.ts:81 `DEFAULT_SITE_TIMEZONE`). 일수 제한은 행위자·작성자 각자 독립 판단.

| 행위 키 | 현재 호출점 (117db70) | 현재 상태 | 필요한 작업 |
|---|---|---|---|
| `login_point` | 없음 (login.ts 에 pointHooks 없음; hooks.ts 에 onLogin 없음) | **미구현** | 로그인 성공 트랜잭션(login.ts:338~363) 안에 훅 추가. "하루 1회" = 사이트 달력일 비교. 케이스: 같은 날 두 번째 0, 23:59 → 00:01 은 5 |
| `insert_document` | document.ts:322-327 (트랜잭션 내), 359-364 (외부) | 호출됨, **NULL 을 0 으로 처리** (아래 AC-013 참조) | 사이트 기본값 해석 |
| `insert_comment` | comment/service.ts:125-130 | 호출됨, 같은 NULL→0 문제. **30일 제한 없음** (부모 문서 기준) | 일수 제한 + 부모 문서 날짜 |
| `upload_file` | 없음 (packages/file/src/attachment.ts 에 훅 없음) | **미구현** | 업로드 성공 지점에 훅. 파일 목록에 있는 attachment.ts 를 쓴다 |
| `download_file` / `download_file_author` | 없음 (download 라우트 2개에 포인트 코드 0) | **미구현**, 금액 −1 / +1 | 라우트 `route.ts:37-38` 의 읽기 검사 뒤에 붙인다 (AC-015 와 동일 위치) |
| `read_document` / `read_document_author` | 없음 | **미구현**. 7일 / 14일 제한 | **M4 파일 목록에 문서 조회 경로가 없다** → 위치 미지정 (아래 §4) |
| `voter` / `voted` (문서 추천) | `onVoteCast` 정의만 (hooks.ts:84) | **미연결**. hooks.ts:91 `isUp ? pointPerVoteUp : pointPerVoteDown` 은 단일 금액이라 행위자·작성자 2분기를 표현할 수 없다 | 훅 시그니처 재설계 + `packages/document/src/vote.ts` 호출 |
| `blamer` / `blamed` (문서 비추천) | 동일 | 동일 (−1 / −2, 각 7일) | 동일 |
| `voter_comment` / `voted_comment` / `blamer_comment` / `blamed_comment` | 없음 | **미구현** | 댓글 추천 경로 (comment/service.ts `voteComment` 는 이번에 읽지 않았다) |

검증 테스트 설계 (AC 검증 1~2 기준):
- `packages/point/src/hooks.test.ts` 에 표의 행마다 케이스: 행위자 금액 / 작성자 금액 / 일수 제한 안쪽(`자기 제한 × 24h − 1분`) / 바깥쪽(`자기 제한 × 24h + 1분`) / 추가 경계 (`read_document` 공지 제외 → 0/0).
- 예: `read_document` 는 7일 1분 경과 시 행위자 0 · 작성자 1, 14일 1분 경과 시 둘 다 0.
- 행위별 호출점 테스트: login.ts, 문서·댓글 작성, 업로드, 다운로드 라우트 2개, 문서 조회, 추천·비추천 경로.
- 추천 훅 연결 확인 명령(AC 문서 그대로): `grep -rnE "\.onVoteCast\(" packages apps/web --include=*.ts --include=*.tsx | grep -v -e '\.test\.' -e packages/point/src -e node_modules` → 현재 0건. 구현 후 1건 이상.

### AC-MEMB-013 — 게시판별 덮어쓰기 (REQ-MEMB-013)

현재 동작 (중요 — AC 기대와 다름):
- `document.ts:322` `board.pointPerDocument !== 0` → NULL 은 통과 → `document.ts:327` `board.pointPerDocument ?? 0` → 훅이 0 을 받아 `hooks.ts:43` 에서 조기 반환. **결과: NULL 게시판의 문서 작성은 0점.**
- `document.ts:359` `(board.pointPerDocument ?? 0) !== 0` → NULL 이면 훅을 호출하지 않음. **결과: 0점.**
- `comment/service.ts:125,130` 도 같은 패턴 → 댓글 NULL 은 0점.
- AC 는 NULL 을 **사이트 기본값**(문서 10, 댓글 3 등)으로 해석하라고 요구한다. 따라서 "NULL → 0" 을 "NULL → 사이트 기본값" 으로 바꾸는 해석 함수가 필요하다. 이는 M4 의 핵심 변경이며, 현 코드의 `?? 0` 은 그 자리에서 제거 대상이다.

케이스:
| # | 입력 | 기대값 |
|---|---|---|
| 013-a | 사이트 기본 문서 10; 게시판 A NULL / B 0 / C 50 | A 10 · B 0 · C 50 |
| 013-b | C 의 값을 관리자 화면에서 지움(NULL) | 다음 문서부터 10 |
| 013-c | 사이트 기본 `voted_comment` 2; 게시판 C 의 `voted_comment` 5 | C 댓글 추천 → 작성자 5; A 댓글 → 2 |
| 013-d | 해석 단위: NULL / 0 / 양수 / 해제 후 NULL | 각 사이트 기본 / 0 / 값 / 사이트 기본 |

- `voted_comment` 같은 열 밖 행위는 `pointOverrides` JSON 에 둔다 (schema.prisma:821 `pointOverrides Json @default("{}")`). 현재 읽기·쓰기 코드 0건 (grep 재확인).
- 검증 2 (마이그레이션 SQL 2개): 이 명령들은 DB 질의이므로 **실행하지 않았다** (지시: DB 는 SELECT 만, 그러나 이번 작업은 읽기 전용 분석으로 한정). M1 에서 실행해야 한다.

### AC-MEMB-014 — 삭제 시 회수 (REQ-MEMB-014)

| 삭제 경로 (117db70) | 현재 회수 호출 |
|---|---|
| `packages/document/src/document.ts:525` `deleteDocument` → `softDeleteDocument` | **없음** |
| `packages/comment/src/service.ts:294` `deleteComment` | **없음** |
| `packages/file/src/attachment.ts:235` `deleteAttachment` | **없음** |

케이스:
- 014-a: 문서 회수 켜짐, 작성으로 10 받음 → 삭제 시 10 회수 1회; 같은 문서 삭제를 다시 처리해도 추가 회수 없음 (멱등). 회수 꺼짐 → 잔액 불변.
- 014-b, 014-c: 댓글·첨부도 같은 방식 (각 1케이스).
- 멱등성 장치 후보: `PointDuplicateSourceError` 가 `index.ts` 에서 재수출된다 (이름으로 보아 source 기반 중복 방지). **동작은 이번에 읽지 않았다 (미확인).** 회수 중복 방지에 재사용 가능한지 `packages/point/src/service.ts` add/subtract 를 먼저 읽어야 한다.
- 대상 테스트: `packages/point/src/hooks.test.ts` 또는 `packages/document/src` 삭제 경로 테스트.

### AC-MEMB-015 — 포인트 부족 시 제한 (REQ-MEMB-015)

| # | 입력 | 기대값 |
|---|---|---|
| 015-a | 다운로드 제한 켜짐, 비용 −20, 잔액 10 | 거부, 부족분 10 안내 (`PointInsufficientError` 재사용 후보) |
| 015-b | 잔액 30 | 내려받기 성공, 잔액 10 |
| 015-c | 읽기 제한 (문서 조회) — 015-a/b 와 동일 방식 | 〃 |
| 015-d | 기존 첨부 읽기 권한 검사 | 먼저 적용: `apps/web/app/api/files/[id]/download/route.ts:37-38` `canReadAttachment` 실패 → 404, 포인트 검사 전에 반환 |

- 차감 함수: `PointService.subtract` (service.ts:77). 시그니처는 이번에 읽지 않았다.
- 테스트: 다운로드 라우트 2케이스 + 문서 조회 경로 2케이스 + 기존 다운로드 라우트 테스트 전부 통과.
- `by-key/[key]/download/route.ts` 는 확인하지 않았다 (미확인). 동일 위치 검사를 넣는지 파일을 읽어야 한다.

---

## 3. M4 수정 예정 파일 목록 vs M3 담당 파일 — 겹침 표

**M3 담당 파일 (plan.md M3 섹션, 117db70)**: `apps/web/server/api/routers/admin/` 아래 인증 로그 라우터(신규 또는 `log.ts`), `apps/web/server/api/routers/admin/index.ts`, `apps/web/app/admin/members/auth-log/page.tsx`(신규), `apps/web/app/admin/members/nickname-log/page.tsx`, `apps/web/server/api/routers/admin/user.ts`.

**M4 수정 예정 파일 (plan.md M4 섹션) + 실측으로 추가 필요한 파일**:

| 파일 | M4 | M3 담당과 겹침 | 비고 |
|---|---|---|---|
| `packages/point/src/service.ts` | 필요 | 없음 | getLevel 시그니처, 해석·제한 |
| `packages/point/src/hooks.ts` | 필요 | 없음 | onVoteCast 재설계, onLogin·onUpload·onDownload·onDelete 신규 |
| `packages/point/src/schemas.ts`, `config.ts` | **plan 목록에 없음, 필요** | 없음 | 레벨 설정·일수 제한 설정 (실측 전제 아님, 미확인) |
| `packages/document/src/document.ts` | 필요 | 없음 | 생성 훅 NULL 해석, 삭제 회수 (525) |
| `packages/document/src/vote.ts` | 필요 | 없음 | 추천 훅 연결 (내용 미확인) |
| **문서 조회 경로** | **plan 목록에 없음, 필요** | 없음 | read_document 훅·read 제한 위치 미지정 — 파일 확정 필요 |
| `packages/comment/src/service.ts` | 필요 | 없음 | 댓글 생성 NULL 해석, 댓글 삭제 회수 (294), 댓글 추천 |
| `packages/file/src/attachment.ts` | 필요 | 없음 | 업로드 훅, 삭제 회수 (235) |
| `apps/web/app/api/files/[id]/download/route.ts` | 필요 | 없음 | 제한 (38행 뒤) |
| `apps/web/app/api/files/by-key/[key]/download/route.ts` | 필요 | 없음 | 미확인 (읽지 않음) |
| `packages/auth/src/login.ts` | 필요 | **간접 겹침 있음** | 아래 참고 |
| `apps/web/server/api/routers/admin/index.ts` | 불필요 | M3 담당 | M4 는 건드리지 않음 |
| `apps/web/server/api/routers/admin/user.ts` | 불필요 | M3 담당 | M4 는 건드리지 않음 |

판정:
1. **파일 경로 일치(직접 겹침): 없음.** M4 목록에는 M3 가 쓰는 `index.ts` · `user.ts` 가 없다.
2. **`packages/auth/src/login.ts` 는 간접 충돌 지점이다.** (a) M4 의 `login_point` 훅이 SUCCESS 트랜잭션(338~363)을 수정한다. (b) 117db70 에서 이미 M2 가 이 파일을 수정했다(`failClosed` 5 호출처). (c) 이 작업 트리에서는 moai2 가 `login.ts` 를 수정 중(세션 시작 시 git status `M`). M3 의 인증 로그 화면이 `login_attempts` 를 읽기만 하는지, 로그인 쓰기 경로를 건드리는지는 M3 파일 목록에 없어 확인되지 않았다. → **M3 와 M4 가 같은 시점에 `login.ts` 를 수정하면 충돌한다. 직렬화 권장.**
3. **M3 가 `user.ts` 의 닉네임 기록(561, 758)을 정리하는 작업은 M4 와 무관하다.** 단, 포인트 회수(AC-014)를 닉네임 로그에 엮지 않도록 주의.
4. 작업 트리의 `user.ts`·`login.ts` 변경분은 이번 분석의 근거로 쓰지 않았다.

---

## 4. 요약 (M4 착수 판단)

1. b1ca8a0 에서 확인한 포인트 훅 상태는 117db70 에서도 그대로다. 단 **`failClosed` 호출처는 4→5 곳**, **닉네임 기록 경로는 1→2 곳** (M2 의 `updateProfile`) 으로 바뀌었다.
2. **AC 와 현재 코드의 가장 큰 차이 2개**: (a) NULL 게시판 금액을 현재는 **0점**으로 처리하는데 AC-013 은 **사이트 기본값**이다. (b) 삭제 회수·다운로드/업로드/로그인/추천(행위자·작성자 2분기) 훅이 **전부 미구현**이다.
3. **plan M4 파일 목록의 누락**: 문서 조회 경로(read_document / 읽기 제한), 설정 스키마(`schemas.ts`·`config.ts`) 가 목록에 없다. 실행 전 확정 필요.
4. **M3 와의 직접 파일 겹침은 없다.** 간접 충돌은 `packages/auth/src/login.ts` 하나. 직렬화를 권장한다.

---

## 5. 미검증 (Gaps) — 이번 분석에서 실행하지 않았거나 확인하지 않은 것

- DB 질의 (AC-013 검증 2 의 마이그레이션 SQL 2개, login_attempts 실측) — 실행하지 않음. 지시에 따라 DB 는 이번 작업 범위 밖.
- 앱·dev 서버·전체 테스트 — 실행하지 않음 (금지 조건).
- `packages/point/src/schemas.ts` 의 `PointSiteConfigSchema` 필드 (레벨 설정·일수 제한 필드 존재 여부) — 미확인.
- `packages/point/src/service.ts` 의 add/subtract 본문 (멱등성, `PointDuplicateSourceError` 동작) — 미확인.
- `packages/document/src/vote.ts` 와 `comment/service.ts` 의 `voteComment` 본문 — 미확인.
- 문서 조회 경로 파일 위치 — 미확인 (목록에 없음).
- `apps/web/app/api/files/by-key/[key]/download/route.ts` 본문 — 미확인.
- 회원 본인 닉네임 변경의 셀프 경로 유무 — 관리자 프로시저 2개만 확인, 본인 경로는 미확인.
- 작업 트리(moai2 수정분) — 근거로 쓰지 않음. `login.ts` `user.ts` 의 현재 미커밋 변경 내용은 확인하지 않음.
- 레벨 표시 위치(AC-011-d "코인" 표기) — 미확인.

---

## 6. 미검증 해소 (기준 HEAD 117db70, 읽기 전용)

모든 명령은 `git show 117db70:<path>` 또는 `git grep … 117db70` 이다. 출력은 실행 결과이며, 긴 출력은 줄 범위로 옮겼다.

### 6.1 schemas.ts · config.ts — 레벨 설정·일수 제한 필드와 M1 키의 관계

```
$ git show 117db70:packages/point/src/schemas.ts | cat -n            (발췌, 53~76행)
 53 export const PointSiteConfigSchema = z.object({
 54   signupBonus: … default(0),          clampToZero: … default(true),   allowNegativeBalance: … default(false)
 57   defaultLevel: … min(1) default(1)
 59   pointName: … default('포인트'),      maxLevel: … min(1).max(1000) default(30)
 62   levelSteps: z.array(z.number().int().min(0)).max(1000).default([]),   // 레벨 n 의 기준점 = levelSteps[n-1]
 63   levelIconSet: … default('default')
 65   actionAmounts: PointActionAmountsSchema.default({}),  66 actionDayLimits: PointDayLimitsSchema.default({})
 67-68 readExceptNotice / readAuthorExceptNotice: default(false)
 70-72 revertDocumentOnDelete / revertCommentOnDelete / revertUploadOnDelete: default(false)
 74-75 disableDownload / disableReadDocument: default(false)
 24  // 일수 제한 11종. 0 = 제한 없음.        (POINT_DAY_LIMIT_KEYS, 25~37행)
$ git show 117db70:packages/point/src/config.ts | cat -n               (발췌, 8~25행)
  8-25  row.clampToZero … row.levelSteps, row.levelIconSet, row.actionAmounts ?? {}, row.actionDayLimits ?? {},
        row.readExceptNotice … row.disableReadDocument  → 전 필드 매핑
$ git show 117db70:packages/db/prisma/schema.prisma | awk '/^model SitePointConfig/,/^}/'   (발췌)
  pointName String @default("포인트") · maxLevel Int @default(30) · levelSteps Int[] @default([])
  actionAmounts Json @default("{}") · actionDayLimits Json @default("{}") · revert*OnDelete · disable*
```

판정:
- **레벨 설정 필드(pointName·maxLevel·levelSteps·levelIconSet)와 일수 제한 필드(actionDayLimits, 11 키)는 M1 에서 이미 추가되어 있다.** zod(schemas.ts) · Prisma(schema.prisma SitePointConfig) · config.ts 매핑이 셋 다 일치한다. **M4 에서 설정 키를 새로 추가할 필요는 없다.** `packages/point/src/config.ts` 는 변경 불필요 → 파일 목록에서 제외(§6.5).
- AC-011 의 레벨 계산식은 이 필드로 구현 가능하다: `level = min(maxLevel, #{n : levelSteps[n-1] ≤ 잔액})`, 빈 배열이면 1. 검산: steps [0,100,500]: 0→1, 99→1, 100→2, 499→2, 500→3, 600→3 ✓ / maxLevel 2 → 600→2 ✓ / steps [] → 1 ✓. (`defaultLevel` 의 용도는 이번에 확인하지 않았다.)
- **일수 제한 키는 11종이며 `login_point` 와 `download_file*`·`upload_file`·`insert_document` 는 키가 없다.** AC-012 의 `login_point` "하루 1회"는 일수 제한 키가 아니라 별도 규칙(사이트 달력일)으로 구현해야 한다. AC-012 표의 "—" 칸과 일치.
- **`clampToZero` 는 저장·조회만 되고 차감 로직에 쓰이지 않는다**(service.ts 의 차감 판정은 `allowNegativeBalance` 만 본다, §6.2). 기존 동작을 바꾸지 않으려면 손대지 않는다.
- 게시판별 값은 `Board.pointOverrides`(JSON)에 둔다. `SitePointConfig` 에는 게시판 단위 필드가 없다.

### 6.2 service.ts add / subtract — 멱등성, PointDuplicateSourceError, 회수 가능성

```
$ git show 117db70:packages/point/src/service.ts | cat -n            (발췌)
 26  async add(input, tx?)
 31  if (input.amount === 0) return this.getBalance(...)
 45  if (input.sourceId != null) {                 // idempotency check (REQ-POINT-004)
 46    const existing = await db.point.findFirst({ where: { sourceType, sourceId } })
 50    if (existing) return member.pointBalance;    // 조용히 잔액 반환, 행 미생성
 56  await db.point.create({ … sourceType, sourceId: input.sourceId ?? null … })
 67  await db.user.update({ … pointBalance: { increment } })
 77  async subtract(input, tx?)
 84  if (input.amount === 0) return this.getBalance(...)
 97  const config = await getSitePointConfig(this.prisma)   // tx 가 아닌 this.prisma 로 읽음
102  if (!config.allowNegativeBalance) {
103    const currentBalance = member.pointBalance
104    if (actualAmount > currentBalance) { actualAmount = currentBalance; reason += ' (clamped from …)' }   // 거부 아님, 깎아서 차감
110  await db.point.create({ … amount: -actualAmount, sourceType, sourceId ?? null })   // 멱등 확인 없음
121  await db.user.update({ … decrement })

$ git show 117db70:packages/db/prisma/schema.prisma | awk '/^model Point \{/,/^\}/'  (발췌)
  sourceType PointSourceType · sourceId Int? · @@unique([sourceType, sourceId])
$ git show 117db70:packages/db/prisma/migrations/20260613000001_add_point_system/migration.sql | grep -n UNIQUE
  26:  CONSTRAINT "points_sourceType_sourceId_key" UNIQUE ("sourceType", "sourceId"),
$ git grep -n "PointDuplicateSourceError\|PointInsufficientError" 117db70 -- ':!*.test.ts'
  packages/point/src/errors.ts:17 (정의 PointInsufficientError) · errors.ts:24 (정의 PointDuplicateSourceError)
  packages/point/src/index.ts:6-7 (재수출)            ← 던지는 곳 0건
$ git show 117db70:packages/point/src/schemas.ts | sed -n '84p'
  sourceType: z.enum(['DOCUMENT','COMMENT','VOTE','DOWNLOAD','FILE_UPLOAD','SIGNUP','MANUAL','SYSTEM','PURCHASE','REFERRAL'])
```

판정:
1. **멱등성은 add 에만 있고 subtract 에는 없다.** add 는 `findFirst(sourceType, sourceId)` 로 같은 키가 있으면 **오류 없이 잔액만 반환**한다. subtract 는 바로 `create` 하므로, 같은 키로 두 번 부르면 **DB 유니크 제약 위반(P2002)** 이 난다(잡는 코드 없음 → 호출자까지 전파).
2. **`PointDuplicateSourceError` 는 정의·재수출만 있고 던지는 곳이 없다.** 중복은 현재 add 의 조용한 no-op 또는 subtract 의 P2002 로만 드러난다. 회수 구현은 이 에러를 던지도록 명시적으로 짜야 한다.
3. **`PointInsufficientError` 도 던지는 곳이 없다.** subtract 는 부족하면 **깎아서 차감**한다(102~108행). AC-015 "거부 + 부족분 안내"는 subtract 로 구현할 수 없다 → 잔액 검사 후 거부하는 별도 경로가 필요하다.
4. **회수를 sourceId 로 중복 없이 처리할 수 있는가: 현재 스키마로는 불가능하다.**
   - `@@unique([sourceType, sourceId])` 는 **회원과 무관한 전역 유니크**다. 원래 지급 행이 `(DOCUMENT, docId)` 이므로, 같은 키로 회수 행을 넣으면 **P2002** 로 실패한다.
   - 회수 행을 별도 키로 만들려면 두 방법 중 하나가 필요하다: (a) `PointSourceType` 에 회수용 값을 추가(Prisma enum + migration 필요, 기존 zod enum 도 함께), 또는 (b) 회수 키를 `sourceId` 와 구분되는 규칙으로 인코딩(예: 음수 또는 별도 네임스페이스) — 둘 다 스키마·마이그레이션 판단이 필요하다.
   - 멱등성(같은 문서를 두 번 삭제해도 한 번만 회수)은 (a)/(b) 와 **별도로 회수 전 `findFirst(회수 키)` 검사**를 넣어야 한다. subtract 가 이를 하지 않으므로 add 와 같은 패턴을 회수 경로에 명시 구현한다.
5. **추가로 드러난 전역 유니크 문제(AC-012 행위자·작성자 2분기에 직접 영향)**: 한 문서의 `read_document` 는 행위자(회원별)와 작성자 두 행을 만든다. 둘 다 `sourceId = docId` 를 쓰면 **두 번째 행이 P2002**, 또는 add 의 `findFirst` 로 **조용히 누락**된다. 다른 회원이 같은 문서를 읽을 때도 같다. 따라서 행위별·당사자별 sourceId 설계(또는 유니크 키에 memberId 추가)가 M4 의 선결 설계 결정이다.
6. `onVoteCast` 가 `sourceId` 를 주지 않아(hooks.ts:95~103) `sourceId = NULL`. PostgreSQL 유니크는 NULL 을 서로 다르게 보므로 **DB 로는 중복이 막히지 않고**, add 의 `sourceId != null` 가드 때문에 멱등 검사도 건너뛴다 → 추천 포인트는 중복 지급될 수 있다. 추천 훅 배선 시 sourceId(추천 행 id 등)를 반드시 넣는다.

### 6.3 추천 훅을 걸 지점 — vote.ts (문서), comment/service.ts voteComment (댓글)

```
$ git show 117db70:packages/document/src/vote.ts | cat -n            (발췌)
 18-22  VoteDocumentSchema: documentId, voterId: z.string().min(1), voteType: UP|DOWN|BLAME
 44     export async function voteDocument(input, ctx)
 50     return ctx.prisma.$transaction(async (tx) => {
 52-55   findUniqueOrThrow({ where: { id }, select: { id: true, votedCount: true, blamedCount: true } })   ← authorId 없음
 58-66   documentVote.findUnique(documentId_voterId_voteType)
 68-85   if (existing) { delete; update count (decrement); return { action:'removed' … } }        ← 회수 지점
 86-109  else { const point = parsed.voteType === 'DOWN' ? -1 : 1; documentVote.create({…, point});
                 document.update(count increment); return { action:'created' … } }                  ← 지급 지점
$ git grep -n "voteDocument(" 117db70 -- apps packages ':!*.test.*'
  apps/web/server/api/routers/content/vote.ts:23 · apps/web/server/api/routers/content/document.ts:325
  (두 호출처 모두 voterId: String(ctx.session.user.id))
$ git show 117db70:packages/comment/src/service.ts | cat -n            (발췌)
 352    export async function voteComment(input, ctx)
 359-366 commentVoteLog.findUnique(commentId_memberId)                 (tx 밖)
 369-371 if (existingLog && existingLog.voteType === parsed.voteType) return existingLog;   // no-op
 373    return ctx.prisma.$transaction(async (tx) => {
 375-378  tx.comment.findUniqueOrThrow({ where: { id }, select: { authorId: true } })   ← 작성자 id 확보 지점
 379-381  if (comment.authorId === parsed.memberId) throw new SelfVoteNotAllowedError(…)  ← 자기 추천 차단 (이미 있음)
 382-417  if (existingLog) { 카운터 감소·증가 + commentVoteLog.update }                       (전환)
 418-420+ else { const log = await tx.commentVoteLog.create(…)  … }                              (신규; 나머지 미확인)
$ git grep -n "voteComment(" 117db70 -- apps packages ':!*.test.*'
  packages/comment/src/router.ts:86 · apps/web/server/api/routers/content/comment.ts:174
```

판정:
- **문서 추천(vote.ts)**: 행위자 id 는 `voterId`(문자열, `String(session user id)`)이다. 훅에는 숫자 `memberId` 가 필요하므로 변환(또는 시그니처 변경)이 필요하다. **작성자 id 는 현재 select 에 없다** → 52~55행 select 에 `authorId`(·`boardId`) 추가가 필요하다. **자기 추천 가드가 없다**(hooks.ts:90 의 self-vote guard 는 훅 안에만 있고 vote.ts 는 이를 거르지 않는다). 훅 2분기 배치: 신규 지급은 **89~109 구간(트랜잭션 내부, `tx` 전달)**, 취소 회수는 **68~85 구간**. `DocumentVote.point` 컬럼(-1/1)은 이미 있으나 포인트 원장과는 무관하다.
- **댓글 추천(voteComment)**: 행위자 `memberId` 는 숫자, 작성자 `authorId` 는 **377~378행 트랜잭션 안에서 이미 조회**된다. 자기 추천 차단은 379~381행에 이미 있다. 2분기 훅 배치: **전환(382~417)과 신규(418~)의 카운터 갱신 직후, 같은 `tx` 로** 호출. 신규(418~)의 나머지 본문은 확인하지 않았다(미확인).
- 두 경로 모두 "행위자(voter) 금액 / 작성자(voted) 금액 / 일수 제한 7일" 을 훅에서 분리 계산한다. 훅 시그니처 `onVoteCast(prisma, {targetAuthorId, voterId, isUp, pointPerVoteUp/Down, boardId}, tx)` 는 **단일 금액**(hooks.ts:91)이라 행위자·작성자 2분기와 회수(취소·전환)를 표현하지 못한다 → **시그니처 재설계**가 필요하다.

### 6.4 문서 조회 경로 확정, by-key 다운로드 라우트 본문

```
$ git grep -n "readedCount\|readCount" 117db70 -- packages apps ':!*.test.*' ':!*.md' ':!migrations'
  (증가 코드 0건. 표시만 있음: packages/board/src/routes/view-page.tsx:154, index-page.tsx:194/221/252/278, TagListPage.tsx:168;
   스키마 packages/db/prisma/schema.prisma:845 readedCount Int @default(0))
$ git grep -n "getDocument(" 117db70 -- apps packages ':!*.test.*'
  apps/web/server/api/routers/content/document.ts:145   getDocument(id, {prisma}, { viewer })     ← tRPC 조회, viewer 검사 있음
  packages/board/src/routes/view-page.tsx:80             getDocument(documentId, { prisma })   ← 상세 화면, viewer 없음
  packages/board/src/routes/edit-page.tsx:49             getDocument(documentId, { prisma })   ← 수정 화면
  packages/document/src/document.ts:947-1000            getDocument 본체 (findUniqueOrThrow + include, viewer 가 있을 때만 검사)
$ git show 117db70:packages/board/src/routes/view-page.tsx | cat -n  (발췌)
  74  export async function BoardViewPage(props)
  79-85 Promise.all([ getDocument(…), prisma.board.findUnique(…), listComments(…), listAttachments(…) ])
  90-91 const access = resolveDocumentAccess({ doc, board, session }); if (access === 'not_found' || !board) notFound();
  92-100 if (access === 'view_denied') → 열람 권한 없음 안내 (반환)
$ git show "117db70:apps/web/app/api/files/by-key/[key]/download/route.ts" | cat -n   (1~61행 전체)
  19-24  findAttachmentByKey: exact storageKey, 또는 변형 키(.thumb|small|medium|large.webp) → base
  34     const attachment = await findAttachmentByKey(storageKey);      // 행이 없으면 null (메뉴 이미지 등)
  35-37  if (attachment && !(await canReadAttachment(attachment, session))) → 404 'File not found'
  39-42  storage.streamRead 미지원 → 501
  44-47  stream 없음 → 404
  53-60  NextResponse(stream), Content-Disposition attachment, nosniff. 포인트 코드 없음.
```

판정:
- **read_document 훅의 위치는 `packages/board/src/routes/view-page.tsx` 의 80~92행 사이**(열람 권한 확인 통과 직후, 화면 렌더 전)로 확정 권장한다. 근거: 117db70 에 `readedCount` 를 올리는 코드가 **하나도 없다**, 즉 "문서 조회"라는 이벤트 자체가 시스템에 정의되어 있지 않다. 상세 화면(view-page)이 사람이 읽는 실제 조회 지점이다.
- **하지 말아야 할 위치: `getDocument` 본체**(document.ts:947~). 수정 화면(edit-page.tsx:49)과 tRPC 조회(content/document.ts:145)도 이를 부르므로, 여기에 넣으면 수정 화면 열람에도 포인트가 나간다.
- **읽기 제한(`disableReadDocument`, AC-015 "읽기 제한도 같은 방식")**: 같은 지점에서 잔액 부족이면 본문 대신 안내를 반환한다(`view_denied` 와 같은 패턴).
- **공지 제외(`readExceptNotice`)**: 공지 여부 필드는 `Document.isNotice`(schema 인덱스에서 확인, 정의 줄 미확인)다. 검사 시 `doc` 에서 읽는다.
- **미결정**: tRPC `content/document.ts:145`(API 조회)도 읽기 이벤트인지. 기본값은 "화면 조회만"으로 두고, API 를 포함하려면 결정이 필요하다.
- **by-key 라우트 판정**: 변경 필요. `attachment` 가 있을 때만(35행 블록 뒤) 다운로드 제한·비용을 건다. `attachment === null`(메뉴 이미지 등 첨부 행 없는 파일)은 **비용 없음**으로 둔다. 변형 키(`.thumb.webp` 등)를 **base 첨부 1회 다운로드**로 셀지, 변형마다 셀지 결정이 필요하다(기본 제안: base 로 귀속, 변형 키는 무료).
- `[id]` 라우트도 같은 위치(38행 뒤)에 붙인다. S3 백엔드에서는 `NextResponse.redirect(url)`(route.ts:68 부근, 이번에 확인한 건 by-key 쪽 대응 줄)으로 빠지므로 **redirect 전에** 차감해야 한다.

### 6.5 M4 파일 목록 확정안

plan.md M4 목록(117db70) 대비:

| 파일 | 판정 | 사유 |
|---|---|---|
| `packages/point/src/service.ts` | **유지** | getLevel 시그니처(173), subtract 거부 경로(부족 시 reject, 현재 clamp 102~108), 회수 멱등 검사, PointDuplicateSourceError 던지기 |
| `packages/point/src/hooks.ts` | **유지** | onVoteCast 2분기·회수 시그니처 재설계(84~105), onLogin·onUpload·onDownload·onRead·onRevert 추가 |
| `packages/point/src/resolve-amount.ts` | **추가(신규)** | NULL → 사이트 기본값 해석을 한 곳에 둔다(AC-013). 현재 `?? 0` 3곳(document.ts 327·364, comment 130)을 이 함수로 대체 |
| `packages/point/src/schemas.ts` | **조건부 추가** | `PointSourceType` 에 회수 값을 추가하는 설계를 택할 때만(§6.2-4). 기본은 변경 없음 |
| `packages/point/src/config.ts` | **제외** | 모든 M1 키가 이미 매핑됨(§6.1). 변경 불필요 |
| `packages/db/prisma/schema.prisma` + 새 migration | **조건부 추가** | §6.2-4 (a) 방식 또는 유니크 키 변경을 택할 때만. 이 경우 M1 이후 새 마이그레이션 디렉터리 |
| `packages/document/src/document.ts` | **유지** | 생성 NULL 해석(322~327, 359~364), 삭제 회수 지점(525 deleteDocument → softDeleteDocument) |
| `packages/document/src/vote.ts` | **유지** | 추천 훅 2분기(68~85 회수, 89~109 지급), select 에 authorId 추가(52~55) |
| `packages/comment/src/service.ts` | **유지** | 생성 NULL 해석(125~130)과 30일 제한(부모 문서 createdAt), voteComment 2분기(373~420), deleteComment 회수(294) |
| `packages/file/src/attachment.ts` | **유지** | 삭제 회수 지점(deleteAttachment 235). 업로드 훅 위치는 attachment 쪽인지 업로드 라우트인지 **미확인** |
| `apps/web/app/api/files/upload/route.ts` | **조건부 추가** | 업로드 성공 기록이 라우트에서 일어나는 것으로 확인될 때만. 현재 미확인(§6.6) |
| `apps/web/app/api/files/[id]/download/route.ts` | **유지** | 38행 뒤 다운로드·읽기 제한 + 차감 |
| `apps/web/app/api/files/by-key/[key]/download/route.ts` | **유지** | 35~37행 뒤, attachment 있을 때만. 변형 키 귀속 규칙 결정 필요 |
| `packages/board/src/routes/view-page.tsx` | **추가** | read_document 훅·읽기 제한의 실제 위치(§6.4). plan 목록에 없던 조회 경로 |
| `packages/auth/src/login.ts` | **유지(M3 뒤 직렬화)** | login_point 훅을 SUCCESS 트랜잭션(338~363) 안에 추가. M3 커밋 이후 착수 |
| `apps/web/server/api/routers/content/vote.ts`, `content/document.ts`, `content/comment.ts` | **검토 대상, 기본 제외** | 호출 시그니처를 바꿀 때만 포함. voterId(문자열)→숫자 변환을 서비스 안에서 처리하면 제외 가능 |
| `apps/web/server/api/routers/admin/index.ts`, `admin/user.ts` | **제외** | M3 담당. M4 와 겹치지 않음 |

결론: 확정 파일 9개(유지 8 + 추가 1 — 기존 목록 대비 `view-page.tsx`·`resolve-amount.ts` 추가, `config.ts` 제외) + 조건부 3개(schemas/schema.prisma+migration/upload route). 선결 설계 결정 3건은 §6.2-4·5, §6.4 에 있다(회수 sourceId 설계, 전역 유니크 해결, 읽기 이벤트 범위).

### 6.6 미검증 (이번 해소에서도 남은 것)
- `packages/point/src/service.ts` `getBalance`·`recompute` 본문 전체, `add` 의 `tx` 동작(트랜잭션 격리) — 이번엔 add/subtract 본문만 읽었다.
- `comment/service.ts` 418행 이후(신규 추천 나머지) — 미확인.
- `apps/web/app/api/files/[id]/download/route.ts` 40~68행의 S3 redirect 분기 세부 — 미확인(by-key 쪽만 확인).
- `apps/web/app/[mid]/[id]/page.tsx`(상세 진입 라우트) — 미확인. `view-page.tsx` 를 부르는지만 plan 설명에 의존.
- 업로드 성공 기록 위치(attachment.ts 대 upload 라우트) — 미확인.
- `Document.isNotice` 정의 줄 — 미확인(schema 인덱스에서만 확인).
- `PointSourceType` Prisma enum 과 zod enum 은 값이 같음을 눈으로 대조했다(schema.prisma enum 10개, schemas.ts:84 10개). 기계 대조는 하지 않았다.
- DB 질의·앱 기동·테스트 실행은 하지 않았다(금지 조건 유지).
