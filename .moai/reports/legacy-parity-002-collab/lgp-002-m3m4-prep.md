# lgp-002-m3m4-prep — SPEC-LEGACY-PARITY-002 M3·M4 사전 조사 (읽기 전용)

- 요청: card `002-M3M4-prep` (moai → moai3)
- 기준 HEAD: `b1ca8a0` (`git rev-parse --short HEAD` 실측). 작업 트리의 `packages/auth/src/login.ts` 는 moai2 가 수정 중(`M`)이라 모든 코드 근거는 `git show HEAD:<path>` 로 읽었다.
- 수행: 파일 수정·git 쓰기·테스트/빌드/dev 서버 실행 없음. DB 는 `SELECT` 만 실행.

---

## 작업 A — M3 착수 전 실측 (login_attempts / nickname 기록)

### A-1. login_attempts 행 수와 결과 분포

명령:
```
docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts -c "select count(*) from login_attempts;"
docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts -c "select result, count(*) from login_attempts group by result;"
```
출력:
```
 count
-------
    60
(1 row)

 result  | count
---------+-------
 SUCCESS |    60
(1 row)
```

### A-2. 최근 10행 (`order by id desc limit 10`)

명령:
```
docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts -c "select * from login_attempts order by 1 desc limit 10;"
```
출력(요약 없이 원문):
```
 id | ip  | identifier | result  |         createdAt
----+-----+------------+---------+----------------------------
 60 | ::1 | admin      | SUCCESS | 2026-11-28 16:02:15.527+00
 59 | ::1 | admin      | SUCCESS | 2026-11-28 13:41:07.626+00
 58 | ::1 | admin      | SUCCESS | 2026-11-22 12:49:13.674+00
 57 | ::1 | admin      | SUCCESS | 2026-11-22 12:47:04.412+00
 56 | ::1 | admin      | SUCCESS | 2026-11-22 12:47:00.235+00
 55 | ::1 | admin      | SUCCESS | 2026-11-22 12:46:55.849+00
 54 | ::1 | admin      | SUCCESS | 2026-11-22 12:46:49.770+00
 53 | ::1 | admin      | SUCCESS | 2026-11-22 08:56:16.396+00
 52 | ::1 | admin      | SUCCESS | 2026-11-22 08:54:27.410+00
 51 | ::1 | admin      | SUCCESS | 2026-11-22 08:49:46.755+00
(10 rows)
```

### A-3. nickname 변경 기록 테이블

명령:
```
docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts -c "select count(*) from nickname_change_logs;"
```
출력:
```
 count
-------
     0
(1 row)
```
- 스키마: `git show HEAD:packages/db/prisma/schema.prisma` → `model NicknameChangeLog` (1554행), `@@map("nickname_change_logs")` (1566행). `\dt` 에서 테이블 존재 확인.

### A-4. 판정: 로그인 성공·실패가 기록되는가

**성공 기록 — 확인됨 (코드 + DB 일치)**
- 코드: `packages/auth/src/login.ts:308` `tx.loginAttempt.create({ data: { ip, identifier, result: 'SUCCESS' } })`. 같은 트랜잭션의 `tx.user.update` (lastLoginIp/lastLoginAt) 와 묶여 있다 (`login.ts:282-283`, 주석 REQ-AUTH-013).
- DB: 60행 전부 `SUCCESS`, `identifier = admin`, `ip = ::1`. 최신 행 2026-11-28 16:02:15 UTC.

**실패 기록 — 코드 경로는 존재, 런타임 기록은 미확인**
- 코드 경로 (HEAD):
  - `packages/auth/src/login.ts:361-380` `failClosed()` 가 `tx.loginAttempt.create({ result: 'INVALID_CREDENTIALS' })` (368행). 호출처 4곳: `login.ts:248` (denied identifier), `:261` (사용자 없음), `:270` (status ≠ APPROVED), `:279` (비밀번호 불일치).
  - `login.ts:176, 195, 212, 227` RATE_LIMITED 행 기록 (CAPTCHA 분기 및 `failCount >= maxErrorCount` 분기 `:226-234`).
  - `login.ts:143-150`: 입력 가드(빈 식별자/비밀번호) 실패는 **LoginAttempt 를 남기지 않는다** (REQ-AUTH-051 주석). M3 에서 이 동작을 "실패 로그에 안 보임"으로 오인하지 말 것.
  - 실패 횟수 집계: `login.ts:162-165` `loginAttempt.count({ result: 'INVALID_CREDENTIALS', ... })`.
  - 2FA 실패: `apps/web/server/api/routers/admin/two-factor.ts:126` (RATE_LIMITED), `:144` (INVALID_CREDENTIALS, `recordTwoFactorFailure`). `identifier` 는 admin User.id.
- DB 실측: `result` 분포에 `INVALID_CREDENTIALS` / `RATE_LIMITED` 행이 **0건**. 즉 현 dev DB 에는 실패 로그가 한 번도 쌓이지 않았다.
- 미확인(Gap): 이것이 "실패 기록 코드가 런타임에서 안 탄다"인지 "dev 에서 실패 로그인을 한 번도 안 했다"인지 DB 만으로는 구분 불가. 판정 근거가 부족하다.
- 권장 실측(실행은 하지 않음, 메인 세션 판단): 로컬 앱에서 잘못된 비밀번호 1회 → `select result, count(*) from login_attempts group by result` 로 `INVALID_CREDENTIALS` 증가 확인. `plan.md:56` 의 착수 전 실측 항목과 일치.

**nickname 변경 기록 — 미기록 상태**
- `nickname_change_logs` 0행. 기록 쓰기 코드 경로는 이번 조사에서 확인하지 않았다(미확인). M3 범위에서 닉네임 변경 로그를 읽는다면 0행 상태를 "기록 누락"으로 단정하기 전에 쓰기 호출처를 먼저 확인해야 한다.

---

## 작업 B — M4 배선 지도 (포인트 훅)

### B-1. `packages/point/src/hooks.ts` 함수별 호출처 (HEAD)

정의 위치: `hooks.ts:36` `export const pointHooks = {`

| 훅 | 정의 | 호출처 (file:line) | 상태 |
|---|---|---|---|
| `onDocumentCreated` | `hooks.ts:38` | `packages/document/src/document.ts:323` (categoryId 있음, 트랜잭션 내부) · `document.ts:360` (categoryId 없음, 트랜잭션 외부 best-effort) | 배선됨 (2곳) |
| `onCommentCreated` | `hooks.ts:61` | `packages/comment/src/service.ts:126` (트랜잭션 `tx` 전달) | 배선됨 (1곳) |
| `onVoteCast` | `hooks.ts:84` | **없음** (정의 외 0건; `git grep onVoteCast HEAD` 결과 hooks.ts 외 없음) | **호출처 0** |
| `onMemberSignedUp` | `hooks.ts:108` | `packages/auth/src/signup.ts:474` (가드 `signup.ts:472` `signupBonus > 0`) | 배선됨 (1곳) |

- **업로드·다운로드 훅: 함수 자체가 없다.** `hooks.ts` 에 `onUpload`/`onDownload` 가 정의되어 있지 않고, 호출처도 0. `boards.pointPerDownload`·`pointPerFileUpload` 컬럼은 `schema.prisma:817-818` 에만 있고 코드 참조는 스키마·마이그레이션·테스트 픽스처뿐 (`git grep pointPerDownload|pointPerFileUpload HEAD`, 비테스트 기준 apps/packages 에 참조 없음).
- `hooks.ts` 헤더 주석 `hooks.ts:2` "document.create, comment.create, vote.cast, signup.bonus 모두 호출" 은 실제 호출 상태와 **불일치**: vote.cast 는 호출처가 없다.

### B-2. `getLevel` 자리표시자

- 위치: `packages/point/src/service.ts:172-175`. 주석 `REQ-POINT-007 (Phase 3 stub — 항상 level 1 반환)`, 본문 `return { level: 1, name: 'default', iconUrl: null, threshold: 0 }`.
- 호출처 (`git grep "getLevel(" HEAD`, 테스트 제외): 0건. 정의만 존재.

### B-3. `board.pointPer*` 를 읽는 모든 지점과 0/null 처리

| 읽는 곳 | 코드 | null 처리 |
|---|---|---|
| `packages/document/src/document.ts:322` | `if (parsed.authorId != null && board.pointPerDocument !== 0)` | `!== 0` 만 검사 → null 은 통과. 이후 인자에서 `?? 0` (`:327`) 으로 0 전달 → `hooks.ts:43` `=== 0` 에서 조기 반환. **결과적으로 포인트 0 지급**. 가드 의미는 중복. |
| `packages/document/src/document.ts:359` | `if (parsed.authorId != null && (board.pointPerDocument ?? 0) !== 0)` | `?? 0` 로 정규화 후 검사. 정확. (트랜잭션 외부 경로) |
| `packages/comment/src/service.ts:125` | `if (parsed.authorId != null && doc.board.pointPerComment !== 0)` | 322 와 동일 패턴: null 통과 → `?? 0` (`:130`) → `hooks.ts:66` 조기 반환. |
| `pointPerVoteUp/Down`, `pointPerDownload`, `pointPerFileUpload` | 읽는 코드 없음 | — |

- 미확인: `comment/src/service.ts:125` 의 `doc.board` 가 어떤 `include`/`select` 로 로드되는지는 이번 조사에서 확인하지 않았다 (95~122행 범위에서 include 문 미발견). `board` 관계가 로드되지 않으면 이 줄은 런타임 오류가 되므로, M4 에서 댓글 경로 테스트 전에 해당 조회문을 직접 확인할 것.
- 관리자 UI: `apps/web` 에서 `pointPer*` 를 읽거나 쓰는 곳은 없다. `apps/web/app/admin/site/points/PointConfigForm.tsx` 는 `signupBonus` 만 다룬다 (`PointConfigForm.tsx:54-60`). 게시판별 포인트 설정 UI 는 HEAD 에 없음.
- 검색 범위: `git grep` (HEAD, `*.test.ts`·`*.spec.ts`·`.moai/`·`.claude/`·`*.md` 제외). 결과 파일 기준 재검증은 하지 않았다.

---

## 요약 (M3·M4 착수 판단에 필요한 사실)

1. 로그인 성공은 DB 에 쌓인다(확인). 실패 로그(`INVALID_CREDENTIALS`/`RATE_LIMITED`)는 코드 경로가 있으나 dev DB 에 0건이라 **미확인** — 실패 로그인 1회 실측 필요.
2. `nickname_change_logs` 는 0행. 쓰기 경로는 미확인.
3. 포인트 훅 호출 상태: document 생성(2곳), comment 생성(1곳), signup(1곳) 배선. **vote.cast 호출처 0**. **업로드/다운로드 훅 함수 자체가 없음**. `getLevel` 은 상수 stub, 호출처 0.
4. `board.pointPer*` 의 null 은 가드를 통과한 뒤 `?? 0` 으로 0 처리되어 결과적으로 지급 0. 단 `document.ts:322`·`comment/service.ts:125` 의 `!== 0` 가드는 null 을 걸러내지 못한다(중복 방어 수준으로 동작은 정확).
5. 미확인 목록: 실패 로그인 런타임 기록, nickname 쓰기 경로, comment 조회의 `doc.board` include, 관리자 측 board pointPer 설정 쓰기 경로(HEAD 에 없음으로 보이나 전수 확인 아님).

## 미검증(Gaps)

- 실패 로그인 실측 (로컬 앱 구동 금지 조건 준수로 미실행)
- `nickname_change_logs` 쓰기 호출처
- `comment/service.ts` 의 `doc` 조회 include
- 작업 트리(moai2 수정분, `login.ts` `M`)의 변경은 본 조사 범위 밖 — 모든 코드 근거는 HEAD 기준

---

## 후속 (moai 요청 3건, 기준 HEAD `b1ca8a0`, `git grep` / `git show HEAD:` 만 사용)

### 후속 1. `nickname_change_logs` 쓰기 경로

명령: `git grep -n "nicknameChangeLog\|NicknameChangeLog\|nickname_change_logs" HEAD -- ':!*.test.ts' ':!*.spec.ts' ':!*__fixtures__*' ':!.moai/*' ':!.claude/*' ':!*.md' ':!packages/db/prisma/migrations/*'`

생성(create) 호출처: **1곳만 존재**
- `apps/web/server/api/routers/admin/user.ts:361` — `tx.nicknameChangeLog.create(...)`, 가드 `user.ts:360` `if (settings.saveChangeLog)`.

조회(read) 호출처 (참고): `user.ts:405-406` (count/findMany), 화면 `apps/web/app/admin/members/nickname-log/page.tsx`.

닉네임 변경 경로별 판정:

| 경로 | 위치 (HEAD) | 닉네임 변경? | 기록 남김? |
|---|---|---|---|
| 관리자 닉네임 변경 | `admin/user.ts:310-372` `updateNickname` → `user.ts:353-357` `tx.user.update({ data: { nickName } })` | 예 | **예, 같은 트랜잭션** (`user.ts:360-369`). 단 `settings.saveChangeLog` 가 꺼져 있으면 기록 없음(REQ-MADM-022, 의도된 동작). 동일 닉네임이면 `user.ts:338-341`에서 조기 반환하여 기록 없음. |
| 회원 본인 닉네임 변경 | 해당 경로 없음 | — | — |

- 회원 본인 닉네임 변경 경로는 HEAD 에 **없다**. `git grep` 결과 `user.update`/`prisma.user.update` 의 `data` 에 `nickName` 을 넣는 곳은 `user.ts:355` 하나뿐이다. 본인 프로필 수정 라우터·`(member)` 설정 페이지는 `settings/messages/page.tsx:31-34` (`allowMessages` 만 갱신)이다.
- 기타 `nickName` 을 쓰는 곳은 **생성**뿐이다: `admin/user.ts:202` (`user.create`, `user.ts:172-205` `create` 프로시저), `admin/members/new/actions.ts:42` (폼 입력, 생성 액션), `install/actions.ts:206,274` (설치 시 관리자 계정 생성). 이들은 닉네임 "변경"이 아니므로 로그 대상이 아니다.
- 결론: 현재 HEAD 에서 닉네임 **변경**을 수행하는 경로는 관리자 `updateNickname` 하나이며 이 경로는 기록을 남긴다(설정이 켜진 경우). 회원 본인 변경 기능은 미구현이다.
- 참고: `nickname_change_logs` 0행(앞선 실측)은 dev 에서 `updateNickname` 을 실행한 적이 없거나 `saveChangeLog` 가 꺼져 있었음을 의미한다. 어느 쪽인지는 DB 의 설정 행(`getNicknameChangeSettings`, `user.ts:50`)을 확인해야 하며 이번 조사 범위 밖이다.

### 후속 2. `packages/comment/src/service.ts:125` 의 `doc.board` 로드

- `service.ts:81-84`: `const doc = await ctx.prisma.document.findUniqueOrThrow({ where: { id: parsed.documentId }, include: { board: true } })` — **`include: { board: true }` 로 로드된다.** (81행 시작, 83행 include)
- `doc.board` 는 `service.ts:86` (`canPerformAction(doc.board, ...)`) 에서도 이미 사용된다. 즉 125행 이전에 같은 객체를 쓰고 있다.
- `service.ts:125-130`: `doc.board.pointPerComment !== 0`, `doc.board.pointPerComment ?? 0`. 이 조회 객체는 스코프 내에서 그대로 쓰인다(재조회 없음).
- 판정: **런타임 오류 가능성 없음 (근거: include 가 같은 함수 스코프에서 보장됨).** `findUniqueOrThrow` 이므로 문서가 없으면 81행에서 먼저 throw 되고, 있으면 `board` 는 관계 로드된 객체다. `board` 가 `Board` 모델의 필수 관계(`Document.board`)라면 null 이 될 수 없다 — 이 관계 정의는 확인하지 않았다(미확인: `schema.prisma` 의 `Document.board` 가 required 인지 — 그러나 include 된 관계가 null 이 되는 경로는 필수 FK 특성상 없다고 판단).
- 주의: `doc.board` 는 `Board` 의 스칼라 필드 전부를 가지므로 `pointPerComment` 는 조회 결과에 포함된다. `select` 로 제한한 것이 아니므로 누락 위험 없음.

### 후속 3. 관리자 쪽 `board.pointPer*` / `pointOverrides` 쓰기 경로 (전수)

명령: `git grep -n "pointPer\(Document\|Comment\|VoteUp\|VoteDown\|Download\|FileUpload\)\|pointOverrides\|point_overrides" HEAD` (테스트·픽스처·md·.moai·.claude 제외) + `git grep -ln "pointOverrides" HEAD` + board 쓰기 지점 전수

결과:
- `pointOverrides`: HEAD 에서 쓰는 곳 **없음**. 참조는 `packages/db/prisma/schema.prisma:821`(정의 `Json @default("{}")`), M1 마이그레이션 SQL, `packages/document/src/__fixtures__.ts` 뿐이다. 읽기·쓰기 모두 코드 없음.
- `pointPer*` (board): **쓰기 경로 없음.** 읽기는 `document.ts:322,327,359,364`, `comment/service.ts:125,130` 뿐이다(앞 보고와 동일). `schema.prisma:813-818` 정의만 있다.
- board 전체를 쓰는 관리자 경로 (`board.update` / `prisma.board.update` / `tx.board.update`), 전수 3곳:
  1. `apps/web/app/admin/boards/[mid]/feed/page.tsx:70-73` — `tx.board.update({ data: { feedConfig: parsed } })`. 쓰는 필드는 `feedConfig` 하나. `pointPer*` 없음.
  2. `apps/web/app/admin/boards/[mid]/permissions/page.tsx:93-96` — `prisma.board.update({ data: { permissions: newPermissions } })`. `permissions` 하나. `pointPer*` 없음.
  3. `packages/board/src/on-install.ts:13` `tx.board.create` 와 `packages/db/src/install/seed.ts:316` `tx.board.create` — 생성 시점. 이 생성 호출에 `pointPer*` 가 들어가는지는 이번에 확인하지 않았다(미확인, 기본값은 스키마상 null).
- 라우터·Server Action·route.ts 확인: `apps/web/server`, `apps/web/app`, `apps/web/lib` 에서 `pointPer`/`pointOverrides` 문자열 0건(테스트 제외). `route.ts` 파일에서도 board 포인트 쓰기 없음 (`git grep` 범위에 포함됨).
- 결론: **HEAD 에 board 포인트 설정(`pointPer*`)과 `pointOverrides` 를 쓰는 관리자 경로는 없다.** 게시판 관리 UI 의 포인트 설정 폼이 M4 의 신규 작업 범위가 된다.

### 미검증 (이번 후속)
- `schema.prisma` 의 `Document.board` 관계가 required 인지 직접 확인하지 않음 (후속 2 판정의 보조 근거).
- `board.create` 두 곳(`on-install.ts:13`, `seed.ts:316`)에 `pointPer*` 가 포함되는지 미확인.
- `user.ts:50` `getNicknameChangeSettings` 의 기본값과 실제 DB 설정 행(`saveChangeLog`)은 미확인. 0행의 원인은 이 값에 따라 달라진다.
