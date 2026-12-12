# lgp-002-m5-prep2 — SPEC-LEGACY-PARITY-002 M5(포인트 관리 화면) 사전 준비 (읽기 전용)

- 요청: moai → moai3. 기준 HEAD `117db70`. 대상: `.moai/reports/legacy-parity-002-collab/lgp-002-m5m7-prep.md`(b1ca8a0 기준)의 재확인 + plan.md §M5(76~84) AC 시나리오 초안 + 수정 파일 목록.
- 수행: `git show 117db70:<path>` / `git grep … 117db70` / `git ls-tree 117db70` 만 사용. 코드 수정·git 쓰기·앱/dev 서버·전체 테스트·DB 질의 없음. 작업 트리는 근거로 쓰지 않음.
- M6·M7 은 요청 범위 밖이지만 prep 에 함께 적힌 줄 번호만 같은 방식으로 재확인해 §4 에 짧게 적었다.

---

## 0. 실행 명령과 실제 출력 (근거, 발췌)

```
$ git show 117db70:apps/web/app/admin/site/points/page.tsx | cat -n        (1~23행)
   14  const config = await getSitePointConfig(prisma);
   20  <PointConfigForm initialConfig={config} />          ← 가드 호출 없음 (layout 에 의존)
$ git show 117db70:apps/web/app/admin/site/points/PointConfigForm.tsx | cat -n   (발췌)
   18  const [config, setConfig] = useState(initialConfig);
   26-30 fetch('/admin/api/site/points/config', { method: 'POST', body: JSON.stringify(config) })   ← state 전체 전송
   56-61 signupBonus  (parseInt || 0)
   71-79 clampToZero  (checkbox)
   85-98 allowNegativeBalance  (checkbox)
  104-112 defaultLevel  (parseInt || 1)
  114     <p>신규 회원의 초기 레벨 (Phase 3 stub: 항상 level 1 반환)</p>
$ git show 117db70:apps/web/app/admin/api/site/points/config/route.ts | cat -n   (1~31행)
  11  import { adminServerActionCheck } from '@/lib/auth/admin-guard';
  14-17 const guard = await adminServerActionCheck(); if (!guard.ok) → 403
  20-21 const body = await req.json(); const config = await setSitePointConfig(prisma, body);   ← zod 파싱은 setSitePointConfig 안
  24-30 catch → 500 { message }                                       ← 검증 실패도 500 으로 나간다
$ git show 117db70:packages/point/src/config.ts | cat -n | sed -n '29,40p'
  33  const current = await getSitePointConfig(prisma);
  34  const merged = PointSiteConfigSchema.parse({ ...current, ...config });   ← 병합 후 전체 파싱
  35-39 upsert({ where: {id:1}, update: merged, create: {id:1, ...merged} })
$ git show 117db70:apps/web/app/admin/layout.tsx | cat -n | sed -n '38,42p'
  38  const session = await auth()
  40  if (!isAdminSession(session)) {
  41    redirect('/login?callbackUrl=/admin')
$ git ls-tree -r --name-only 117db70 -- apps/web/app/admin/boards
  boards/[mid]/{categories,extra-keys,feed,permissions}/page.tsx (+ 테스트)       ← 게시판 포인트 화면 없음
$ git ls-tree -r --name-only 117db70 -- apps/web/app/admin/members | grep -i point
  members/[id]/points/page.tsx · members/[id]/points/PointAdjustForm.tsx          ← 회원별 포인트 화면만 존재
  (members/points/ 목록 화면 없음; admin/site/points 에도 목록 없음)
$ git show 117db70:apps/web/app/admin/boards/[mid]/permissions/page.tsx | cat -n | sed -n '27,47p;76,98p'  (발췌)
  32-35 headers → x-site-id, 실패 시 notFound
  37-40 auth → !isAdmin 이면 redirect
  42-43 getModuleInstanceByMid → 없으면 notFound
  45-47 prisma.board.findUnique({ where: { moduleInstanceId } })
  78    await assertAdminServerAction()
  93-96 prisma.board.update({ where: …, data: { permissions } })
$ git show 117db70:packages/db/prisma/schema.prisma | sed -n '685,712p;813,821p' | grep -n "pointName\|pointOverrides\|pointPer\|levelSteps"
  pointName / maxLevel / levelSteps / levelIconSet (M1)           · pointPerDocument … pointPerFileUpload · pointOverrides Json
$ git show 117db70:packages/point/src/schemas.ts | cat -n | sed -n '24,26p;42,66p'
  24  // 일수 제한 11종. 0 = 제한 없음.
  42  // 키가 빠진 저장값은 0 으로 채운다. 알 수 없는 키는 버린다.
  43-51 zeroFilled(keys, min?)  — 금액 키는 min 없음(음수 허용), 일수 키는 min(0)
  53-76 PointSiteConfigSchema (levelSteps: z.array(int ≥0).max(1000) — 단조성 검사 없음)
$ git show 117db70:.moai/specs/SPEC-LEGACY-PARITY-002/acceptance.md | sed -n '202,209p'
  AC-MEMB-016 — Given 회원 3명(관리자 1, 정회원 2) / When 그룹 "정회원", 닉네임 검색 / Then 해당 회원만 잔액·레벨, 링크 /admin/members/<id>/points / And 관리자 필터 → 관리자 1명
$ git show 117db70:apps/web/server/api/routers/admin/user.ts | cat -n | sed -n '203,215p'
  203 list: protectedAdminProcedure
  206 searchTarget: enum(userId,emailAddress,nickName,phoneNumber,lastLoginAt,description)
  207 searchQuery  · 208 status  · 209 filterAdmin: z.boolean()  · 212 groupId  · 213 page(1)  · 214 pageSize(50, max 100)
  331 select: { pointBalance: true, … }   (list 의 select 안) · 360 pointBalance: u.pointBalance (list 매핑)
  ← 레벨 필드는 응답에 없다
$ git show 117db70:apps/web/components/admin/AdminSidebar.tsx | cat -n | sed -n '98,102p'
  98 회원 관리 /admin/members · 99 회원 그룹 · 100 회원 등록 · 101 회원 설정 · 102 포인트 → /admin/site/points
$ git show 117db70:.moai/specs/SPEC-LEGACY-PARITY-002/spec.md | grep -n "REQ-MEMB-016 (\|REQ-MEMB-013 (\|REQ-MEMB-012 ("
  REQ-MEMB-012 "기본 금액 입력" 언급 · REQ-MEMB-013 "게시판별 화면(설정·지움, login 제외)" · REQ-MEMB-016 "포인트 목록(검색·그룹·관리자 필터·페이지·행 링크)"
```

---

## 1. b1ca8a0 prep 주장 → 117db70 재확인

| 항목 | b1ca8a0 주장 | 117db70 실측 | 판정 |
|---|---|---|---|
| `page.tsx` 조회·전달 (14, 20) | 동일 | 14, 20 | 유효 |
| `page.tsx` 가드 없음, layout 의존 | `layout.tsx:38-41` | `layout.tsx:38`(auth) · `40-42`(검사·redirect) | 유효 (줄 1 이동) |
| 폼 fetch 가 state 전체 전송 | `:26-30` | `26-30` | 유효 |
| 폼 입력 4개 (signupBonus·clampToZero·allowNegativeBalance·defaultLevel) | 56-61 / 73-77 / 88-92 / 106-109 | 56-61 / 71-79 / 85-98 / 104-112 | 유효, **줄 번호 갱신** |
| "Phase 3 stub" 도움말 문구 | `:114` | `:114` | 유효 (AC 검증 grep 은 service.ts 만 본다 — 아래 §2 AC-011 주의) |
| 라우트 가드 403, 본문 그대로 전달 | 13-17 / 20-21 | 14-17 / 20-21 | 유효 |
| 라우트 catch → 500 (prep 에 없던 사실) | — | `route.ts:24-30` | **추가 발견**: 검증 실패(zod)가 400 이 아니라 500 |
| M1 13열 보존 (병합) | `config.ts:34` | `config.ts:33-34` | 유효. 병합 로직은 동일. DB 실측 미실행 |
| `actionAmounts` 16 · `actionDayLimits` 11 zero-fill | `schemas.ts:42-51` | 42-51 | 유효 |
| 게시판 하위 화면 형태(feed·permissions) | feed 27-57, perms 32-98 | permissions 32-47 · 78 · 93-96 (feed 는 미재확인) | 유효 (permissions 기준) |
| `apps/web/app/admin/boards/[mid]/` 아래 points 화면 없음 | (암묵) | 하위: categories·extra-keys·feed·permissions 만 | 확인 |
| 포인트 목록 화면 없음 | (plan 신규) | `admin/members/points/`·`admin/site/points/list` 없음 | 확인 |
| `pointOverrides` JSON 형태 미정 | 미확인 | 스키마 주석 없음, 코드 쓰기·읽기 0 | 유효 (그대로 미정) |

M6·M7 부분(범위 밖, 줄 번호만 재확인):

| 항목 | 117db70 | 판정 |
|---|---|---|
| 로그인 탭 액션 스키마 4필드 | `members/settings/actions.ts:120-125` | 유효 |
| 기능 탭 액션 파싱 4필드 | `actions.ts:246-251` | 유효 |
| 라우터 `failedAttemptWindowMinutes`·`invalidateOtherSessions` `.default` | `settings.ts:92,94` | 유효 |
| 기능 7종 `.default(true)` | `settings.ts:114-120` | 유효 |
| `login()` 의 `windowMinutes` 기본값 | **`login.ts:200`** (prep 은 `:160`) | **줄 이동** (`:200 windowMinutes ?? 10`) |
| `config.ts` 가 `windowMinutes` 를 전달하지 않음 | `config.ts:167` 주석 (`windowMinutes 는 저장 화면이 없어 건드리지 않는다`) | 유효 |
| `invalidateOtherSessions` "HEAD 어디에서도 읽지 않음" | **정정**: `settings.ts:486` 에서 읽는다(설정 조회 함수) · `settings.ts:541-542` 에서 씀. 로그인 판정에서는 읽지 않음 | **부분 폐기** — "로그인 세션 무효화 로직 없음" 은 유효, "읽는 곳 없음" 은 폐기 |
| `invalidateOtherSessions` 사용처 | `settings.ts:94,486,541-542` (그 외 없음) | 확인 |

---

## 2. M5 — AC 별 테스트 시나리오 초안

plan.md §M5 대상 REQ: REQ-MEMB-011(설정 입력), 012(기본 금액 입력), 013(게시판별 화면), 016. AC 파일의 수용 기준 중 M5 화면과 직접 관련된 것은 AC-011, AC-013, AC-016 이다. **AC-012 는 지급 로직만 다루고 입력 화면 기준이 없다**(§2.2 갭).

### 2.1 AC-MEMB-011 — 포인트 이름·레벨 설정 입력 (REQ-MEMB-011)

| # | 입력 (화면) | 기대 (저장 후 재조회) | 검증 대상 |
|---|---|---|---|
| 011-S1 | 표시 이름 "코인" 입력 → 저장 | `getSitePointConfig().pointName === "코인"` | `PointConfigForm.tsx` (입력 없음 → **추가 필요**), `route.ts:20-21`, `config.ts:33-39` |
| 011-S2 | 최대 레벨 2 → 저장 | `maxLevel === 2` | 〃 (입력 없음 → 추가) |
| 011-S3 | 레벨 기준점 `0,100,500` → 저장 | `levelSteps === [0,100,500]`; 빈 입력 → `[]` | 〃 (입력 없음 → 추가) |
| 011-S4 | 아이콘 세트 `default` → 저장 | `levelIconSet === "default"` | 〃 |
| 011-S5 | 기존 4필드만 바꾸고 저장 | M1 신규 13열이 저장 전과 같다 | `config.ts:33-34` 병합 (코드 근거; DB 실측은 미실행) |
| 011-S6 | `maxLevel = 1001` | 저장 거부, 화면에 메시지 | `schemas.ts:60` (max 1000). 현재 라우트는 **500** 반환(`route.ts:24-30`) → 400 으로 바꿀지 결정 |
| 011-S7 | `levelSteps = 500,100` (비단조) | 정책 결정 필요 | `schemas.ts:62` 는 단조성 검사 없음 → **M5 검증 규칙 추가 여부 결정** |
| 011-G | 도움말 "Phase 3 stub" 문구 | 제거 | `PointConfigForm.tsx:114` — AC-011 검증 grep 은 `packages/point/src/service.ts` 만 대상이라 **이 문구는 AC 로 잡히지 않는다**. M5 에서 같이 고친다 |

### 2.2 REQ-MEMB-012 — 행위별 기본 금액·일수 입력 (AC 기준 없음 → 제안)

AC-012 는 지급 결과만 검증하고 **관리자가 기본 금액을 입력하는 화면**은 기준이 없다. 아래는 REQ-MEMB-012 문장에서 도출한 제안이며, `acceptance.md` 에 AC 를 추가할지 결정이 필요하다.

| # | 입력 | 기대 |
|---|---|---|
| 012-S1 | 금액 16키 입력 (표 `AC-012` 의 기본값: login 5, insert_document 10, … download −1/+1, read 1/1, 추천 1/2, 비추천 −1/−2) | 16키 전부 `actionAmounts` 에 저장, 재조회 시 같은 값 |
| 012-S2 | 일수 제한 11키 입력 (`0` = 제한 없음) | `actionDayLimits` 저장. 음수 입력은 거부 (`schemas.ts:51` min(0)) |
| 012-S3 | 음수 금액 (download −1, blamer −1) | 허용 (`schemas.ts:43-51` 금액 키는 min 없음) |
| 012-S4 | 공지 제외 토글 `readExceptNotice`·`readAuthorExceptNotice` | 저장 (REQ-MEMB-012 "공지 제외") |
| 012-S5 | 기본 금액 화면이 `login_point` 를 포함하는지 | 포함 (REQ-013 의 "login 제외" 는 게시판별 화면에만 적용) |

입력 UI 가 필요한 기존 M1 필드 전체 목록 (현재 폼에 **없는** 13열 + 행위 금액·일수 맵):
`pointName`, `maxLevel`, `levelSteps`, `levelIconSet`, `actionAmounts`(16), `actionDayLimits`(11), `readExceptNotice`, `readAuthorExceptNotice`, `revertDocumentOnDelete`, `revertCommentOnDelete`, `revertUploadOnDelete`, `disableDownload`, `disableReadDocument`. 근거: `PointConfigForm.tsx` 입력 4개 (§0), `schema.prisma:692-709`.

### 2.3 AC-MEMB-013 — 게시판별 화면 (REQ-MEMB-013)

게시판 `mid` 기준 화면 1개로 금액 6열과 `pointOverrides` 를 다룬다. 쓰기는 기존 `boards/[mid]/permissions` 와 같은 인라인 Server Action + `assertAdminServerAction()` 패턴(`permissions/page.tsx:78,93-96`).

| # | 입력 | 기대 (DB) | 비고 |
|---|---|---|---|
| 013-S1 | 게시판 A 빈칸, B `0`, C `50` (문서 포인트) | A `NULL`, B `0`, C `50` | 빈칸 → NULL, `0` → 0 을 **구분**해야 함. 기존 폼 패턴 `parseInt \|\| 0`(PointConfigForm:60)을 그대로 쓰면 빈칸이 0 이 되어 **AC 위반** |
| 013-S2 | C 의 값 지우기 → 저장 | C `NULL` | 다음 문서 지급은 M4 resolver(사이트 기본 10) |
| 013-S3 | `voted_comment` 5 저장 (C) | `pointOverrides` 에 `voted_comment: 5`, A 는 키 없음 | **JSON 형태 미정**: 키 없음 = 사이트 기본. 부분 저장 시 merge 할지 replace 할지 결정 필요 |
| 013-S4 | 화면에 `login_point` 가 있는지 | **없어야 함** | REQ-013 "login 제외" |
| 013-S5 | 존재하지 않는 `mid` | `notFound()` | `permissions/page.tsx:42-43` 패턴 |
| 013-S6 | 로그인 안 한 사용자·관리자 아님 | `redirect` (로그인 페이지) | `permissions/page.tsx:37-40` 패턴 |
| 013-S7 | 인라인 액션 직접 호출 | `assertAdminServerAction` 실패 시 거부 | `permissions/page.guard.test.tsx` 와 같은 형태의 테스트 필요 |
| 013-S8 | 금액 입력 시 사이트 기본값 표시 | placeholder 로 사이트 기본값 표시(NULL 과 구분) | `actionAmounts` 읽기 — M4 의 기본값 규칙과 일치해야 함 |

### 2.4 AC-MEMB-016 — 포인트 목록 (REQ-MEMB-016)

기존 `admin.user.list` 를 재사용하면 `user.ts` 를 고치지 않아도 된다. 입력 `searchTarget/searchQuery`, `groupId`, `filterAdmin`, `page/pageSize` 가 모두 있다(`user.ts:206-214`). 응답 `pointBalance` 는 `user.ts:331,360` 에 있다. **레벨은 응답에 없다** → 행마다 M4 의 레벨 계산 함수(순수 함수, DB 추가 조회 없음)로 계산한다.

| # | 입력 | 기대 | 검증 |
|---|---|---|---|
| 016-S1 | 그룹 "정회원", `searchTarget=nickName`, 검색어 | 정회원 2명 중 검색 일치만 | `user.ts:206,212` |
| 016-S2 | 행마다 잔액·레벨 표시 | 잔액 `pointBalance`, 레벨 = M4 함수 결과 | 레벨 함수 의존 (M4) |
| 016-S3 | 행 링크 | `/admin/members/<id>/points` | 링크 대상 **존재 확인**: `apps/web/app/admin/members/[id]/points/page.tsx` (117db70) |
| 016-S4 | `filterAdmin=true` | 관리자 1명만 | `user.ts:209` |
| 016-S5 | `pageSize=101` | 거부 | `user.ts:214` max(100) |
| 016-S6 | 페이지 2 | 다음 묶음 | `user.ts:213` |

- 목록 화면의 위치는 plan 에 없다. 후보: `apps/web/app/admin/members/points/page.tsx`(회원 관리 메뉴 아래, 정적 세그먼트가 `[id]` 보다 우선) — **위치 결정 필요**.

### 2.5 M5 에서 발견한 갭 (plan·AC 에 없는 것)

1. AC-012 에 입력 화면 기준 없음 → 012-S1~S5 를 AC 로 추가할지 결정.
2. 게시판별 화면은 "설정 안 함(NULL)"과 "0점"을 구분해야 하는데, 기존 폼 패턴은 빈칸을 0 으로 만든다 (013-S1).
3. `pointOverrides` JSON 의 키·merge 규칙 미정 (013-S3). M4 의 해석 함수와 같은 규칙이어야 한다.
4. 검증 실패가 500 으로 나간다 (`route.ts:24-30`). 화면이 메시지를 보이려면 400 변환이 필요하다 (011-S6).
5. "Phase 3 stub" 도움말 문구가 AC 검증 대상 밖이다 (011-G).

---

## 3. M5 수정 파일 목록 — M4 확정안(prep2 §6.5)과의 겹침

M4 확정안(§6.5): 유지 = point/service.ts, point/hooks.ts, document/document.ts, document/vote.ts, comment/service.ts, file/attachment.ts, files download 2개, login.ts(M3 뒤) · 추가 = board/src/routes/view-page.tsx, point/resolve-amount.ts · 제외 = point/config.ts · 조건부 = point/schemas.ts, db/schema.prisma + migration, files/upload/route.ts.

| 파일 | M5 판정 | 사유 | M4 겹침 |
|---|---|---|---|
| `apps/web/app/admin/site/points/PointConfigForm.tsx` | **수정** | 입력 13열 + 금액 16 + 일수 11 추가, 도움말 114행 수정 | 겹침 없음 (M4 파일 아님) |
| `apps/web/app/admin/site/points/page.tsx` | 수정 가능성 낮음 | 조회·전달은 그대로. 화면 분리(금액·일수 탭)할 때만 변경 | 없음 |
| `apps/web/app/admin/api/site/points/config/route.ts` | **수정(선택)** | 500 → 400 변환(011-S6). 가드 13~17행은 그대로 둔다. `route.test.ts` 가 가드를 검증하므로 통과 유지 | 없음 |
| `apps/web/app/admin/boards/[mid]/points/page.tsx` | **신규** | 게시판별 화면 (feed·permissions 와 같은 형태). 위치는 `site/points` 가 아니라 `boards/[mid]` 권장 | **개념 겹침**: NULL/0 해석 규칙이 M4 `resolve-amount.ts` 와 같아야 함 |
| `apps/web/app/admin/boards/[mid]/points/PointOverrideForm.tsx` (또는 page 안 액션) | **신규** | 금액 6열 + `pointOverrides` 입력 | 〃 |
| `apps/web/app/admin/boards/[mid]/points/page.guard.test.tsx` | **신규** | 013-S7 가드 테스트 (permissions 패턴) | 없음 |
| `apps/web/app/admin/members/points/page.tsx` | **신규 (위치 결정 필요)** | 포인트 목록 (016). 레벨 계산 함수 호출 | **M4 의존**: 레벨 함수(`getLevel` 개정 결과 또는 순수 함수) |
| `apps/web/app/admin/members/points/*` 의 조회 | 기존 재사용 | `admin.user.list` (`user.ts:203-215`) | **M3 담당 파일** (`user.ts`) — **수정하지 않는다**. 응답에 레벨이 없으므로 M4 함수로 행마다 계산 |
| `apps/web/components/admin/AdminSidebar.tsx` | 조건부 | 목록 메뉴 항목을 추가할 때만 (98~102행). 추가 시 `AdminSidebar.test.tsx:195` 목록 갱신 | 없음 |
| `packages/point/src/config.ts` | 수정 불필요 | `setSitePointConfig` 병합이 M5 폼을 그대로 받는다 | M4 에서도 제외 → **겹침 없음** |
| `packages/point/src/schemas.ts` | **조건부** | levelSteps 단조성·pointName 규칙 등 검증을 스키마에 넣을 때만. M4 에서도 조건부 변경 대상 → **겹침 있음**(같은 파일을 두 SPEC 단계가 건드릴 수 있음) | **겹침** |
| `packages/point/src/board-config.ts` (신규, 제안) | **신규 제안** | 게시판 금액 입력 zod (빈칸=NULL, 0=0) + pointOverrides 형태. M4 `resolve-amount.ts` 와 같은 모듈 경계로 둘지 결정 | **겹침(개념)**: 같은 패키지, 같은 NULL 규칙 |
| `apps/web/server/api/routers/admin/user.ts` | **수정 안 함** | M3 담당. `user.list` 를 재사용하므로 불필요 | **M3 겹침** |
| `apps/web/app/admin/members/[id]/points/*` | 수정 안 함 | 회원별 화면은 M5 범위 밖 (AC-016 링크 대상으로만 사용) | 없음 |

### 3.1 겹침 요약

- **M4 확정안과 직접 같은 파일: `packages/point/src/schemas.ts`(조건부 둘 다).** 두 SPEC 단계가 같은 파일을 수정할 수 있으므로 **직렬화**하거나 M4 가 끝난 뒤 M5 에 넣는다.
- **M4 와 같은 규칙(개념 겹침)**: NULL=사이트 기본, 0=0 해석. M4 `resolve-amount.ts` 와 M5 `board-config.ts`(제안) 의 경계를 정해야 한다. 한쪽에서 규칙을 정하고 다른 쪽이 재사용하는 것을 권장.
- **M4 레벨 계산 함수에 의존**: AC-016 의 레벨 열. M4 가 `getLevel` 을 개정하기 전까지 M5 목록 화면은 레벨 열을 채울 수 없다.
- **M3 와 겹침**: `user.ts` 는 M5 가 수정하지 않는다(재사용). 따라서 M3 와 충돌하지 않는다.
- M4 확정안의 `view-page.tsx`, `resolve-amount.ts`, `login.ts`, document/comment/files 파일은 M5 목록과 겹치지 않는다.

---

## 4. M6·M7 재확인 요약 (범위 밖, 참고)

- 로그인 탭: 액션 4필드(`actions.ts:120-125`), 라우터 6필드(`settings.ts:86-95`), `.default` 덮어쓰기 판정 유효.
- `login.ts` 의 `windowMinutes` 기본값 줄 이동: `:160` → **`:200`**.
- `invalidateOtherSessions` 는 `settings.ts:486`(읽기)·`541-542`(쓰기) 에서 쓰인다. "읽는 곳 없음" 은 폐기. 로그인 판정 경로에서는 여전히 읽지 않는다.
- 기능 탭: 액션 4필드(`actions.ts:246-251`), 라우터 11필드(`settings.ts:106-121`) 유효.
- 미재확인: 회원 설정 Server Action 들의 `assertAdminServerAction` 부재 주장(prep §Gaps 2)은 이번에 다시 보지 않았다.

---

## 5. 미검증 (Gaps)

- DB 실측(011-S5 의 M1 열 보존, 013-S1 의 NULL 저장) — 실행하지 않음.
- 화면 렌더·브라우저 절차(AC-016 "브라우저 절차") — 실행하지 않음.
- `apps/web/app/admin/boards/[mid]/feed/page.tsx` 의 최신 본문 — permissions 만 재확인. feed 는 줄 번호를 다시 읽지 않았다.
- `apps/web/app/admin/members/[id]/points/page.tsx` 본문 — 존재만 확인, 내용 미확인.
- `admin.user.list` 의 응답 객체 소속(331 select 가 list 프로시저 안인지): 프로시저 범위는 203 에서 시작해 362 근처에서 끝나는 것으로 판단했으나 정확한 종료 행은 미확인.
- `layout.tsx` 가 `/admin/site/points` 하위 전체를 덮는지(라우팅 설정) — 미확인 (prep Gap 6 과 같음).
- AdminSidebar 테스트의 정확한 목록 구조 — 195행 근처만 확인.
- `route.test.ts` 가 500/400 어느 쪽을 기대하는지 — 미확인 (파일 본문 미독).

---

## 6. M4 결정 반영

- 기준: HEAD `0c6475e`. 작업 트리(moai2 수정 중)는 근거로 쓰지 않았다. 읽기 전용.
- 결정 원문: `.moai/state/collab/lgp-002-m4-decision.md` (작업 트리 파일). **HEAD 에는 없다** (`git show 0c6475e:.moai/state/collab/lgp-002-m4-decision.md` → `fatal: … exists on disk, but not in '0c6475e'`). 아래는 결정 문장을 HEAD 코드와 대조한 결과다.
- 결정 요지: `Point @@unique([sourceType, sourceId])` → `@@unique([sourceType, sourceId, memberId])`. 회수는 `*_REVOKE` 종류로 **새 행**. 지급 행은 지우지 않음. 마이그레이션 1개.

### 6.1 HEAD 사실 (실제 출력)

```
packages/db/prisma/schema.prisma:371  pointBalance Int @default(0)        (User)
packages/db/prisma/schema.prisma:664-681 model Point { memberId, amount, reason, sourceType, sourceId Int?, boardId, createdAt
                                          @@unique([sourceType, sourceId]) ... }
schema.prisma:761-771 enum PointSourceType { DOCUMENT COMMENT VOTE DOWNLOAD FILE_UPLOAD SIGNUP MANUAL SYSTEM PURCHASE REFERRAL }   ← *_REVOKE 없음
packages/db/prisma/migrations/20260613000001_add_point_system/migration.sql:26  CONSTRAINT "points_sourceType_sourceId_key" UNIQUE ("sourceType", "sourceId")
packages/point/src/service.ts:69      add:      pointBalance increment (amount)
packages/point/src/service.ts:123     subtract: pointBalance decrement (actualAmount), row amount = -actualAmount
packages/point/src/service.ts:99-108  subtract: allowNegativeBalance 가 false 면 잔액까지 clamp, reason 에 "(clamped from N)" 덧붙임
packages/point/src/service.ts:181-186 recompute: point.aggregate _sum.amount → pointBalance 재계산
packages/point/src/service.ts:45-53   add 의 멱등 검사: findFirst({ sourceType, sourceId }) — memberId 없음
packages/point/src/service.ts:156     getHistory: createdAt desc, id desc
apps/web/app/admin/api/points/adjust/route.ts:37-49  add/subtract 모두 sourceType: 'MANUAL', sourceId 없음 (→ NULL)
apps/web/app/admin/members/[id]/points/page.tsx:25,38  화면 잔액 = user.pointBalance (저장값, 합계 아님)
apps/web/app/admin/members/[id]/points/page.tsx:64  <td>{row.sourceType}</td>   ← enum 값 원문 표시
apps/web/app/admin/members/[id]/points/page.tsx:66-71 amount >= 0 초록 / 음수 빨강, 부호 표시
git grep "sourceType_sourceId" 0c6475e → points 복합키 이름 사용처 없음 (notification 의 키만 있음)
```

### 6.2 REVOKE 행을 내역 화면에 어떻게 보일지 (M5 `[id]/points/page.tsx`)

- **원문 노출 문제**: 현재 `page.tsx:64` 은 `sourceType` 을 원문 그대로 찍는다. `DOCUMENT_REVOKE` 가 그대로 보인다. → **라벨 맵** 을 둔다 (`DOCUMENT` → 글 작성, `DOCUMENT_REVOKE` → 글 작성 회수 등). 맵은 화면 쪽 한 곳에 둔다. M4 쪽 변경 없음.
- **색은 자동**: 회수 행은 금액이 음수라서 `page.tsx:66-71` 로직에 따라 빨강·`-` 표시가 자동으로 된다. 별도 분기 불필요.
- **회수 금액은 지급 금액과 같지 않을 수 있다**: `subtract` 가 잔액까지 clamp 한다 (`service.ts:102-108`). 지급 후 포인트를 쓴 회원의 회수는 원래 지급액보다 작은 음수 행이 되고, reason 에 `(clamped from N)` 이 붙는다. 화면은 금액을 그대로 보여주고, "지급을 완전히 취소했다"는 문구를 쓰지 않는다.
- **짝 찾기**: 회수 행과 지급 행을 잇는 것은 `sourceId`(그리고 `sourceType` 접두) 뿐이다. 현재 화면은 `sourceId` 를 보여주지 않는다. 짝을 보이려면 `sourceId` 열 또는 "원 지급 #id" 표시가 필요하다 → M5 범위 결정 사항.
- 정렬은 `createdAt desc, id desc` (`service.ts:156`)라서 지급과 회수는 보통 인접하지 않다. 짝 표시 없이는 흐름이 끊겨 보인다.

### 6.3 회원별 합계 계산이 바뀌는가

- **결론: 합계 정의는 바뀌지 않는다.** 저장 잔액 `pointBalance` 는 행 금액의 합과 같아야 하는 불변식이다 (`add` 는 +, `subtract` 는 −, `recompute` 는 `_sum`). `*_REVOKE` 행을 **음수 금액**으로 쓰면 합이 그대로 맞는다.
- 화면 잔액 (`page.tsx:25,38`), 회원 목록 잔액 (AC-016 `user.list` 의 `pointBalance`), 레벨 계산 (M4 `getLevel`, 잔액 입력) 모두 **영향 없음**.
- **바뀌는 것은 "행을 어떻게 읽는가"**: 지급 행만 합산하거나 양수 행만 세는 코드가 있으면 틀린다. HEAD 에는 그런 코드가 없다 (`git grep` 으로 `_sum`/`aggregate` 는 `service.ts:181` 한 곳). M5 의 **합계 표시를 행 합산으로 만들지 말 것** — 저장값을 쓴다.
- **M4 코드 블로커 (M5 화면이 의존)**: `service.ts:45-53` 의 멱등 검사가 `memberId` 없이 `sourceType+sourceId` 로만 찾는다. DB 키를 `memberId` 포함으로 바꾸면 DB 는 다른 회원의 같은 `sourceId` 를 허용하지만, **코드는 두 번째 회원의 지급을 조용히 무시한다** (`return member.pointBalance`). 이 검사에 `memberId` 를 넣는 것이 M4 의 필수 변경이다. 빠지면 같은 글의 추천자·글쓴이 2행 중 하나가 사라진다.

### 6.4 관리자 수동 지급·차감의 sourceType/sourceId 와 unique 충돌

- 현재: `adjust/route.ts:37-49` 는 `sourceType: 'MANUAL'`, `sourceId` 없음 → DB 에는 `sourceId = NULL` 로 들어간다.
- **충돌 없음 (현재와 결정 후 모두)**: PostgreSQL UNIQUE 는 기본적으로 NULL 을 서로 다른 값으로 본다 (`NULLS DISTINCT`, migration 26행에 그 옵션 없음). 따라서 `MANUAL` 행 여러 개가 `sourceId NULL` 이어도 unique 위반이 나지 않는다. `add` 의 멱등 검사도 `sourceId != null` 가드 (`service.ts:45`) 때문에 MANUAL 을 건너뛴다.
- **권고**: M5 의 수동 지급·차감은 `sourceId` 를 **NULL 로 둔다**. 임의 번호를 넣으면 같은 회원 + 같은 번호에서만 충돌이 생기는데, 그 번호의 출처가 없으므로 의미가 없다. 중복 제출 방지는 DB 가 아니라 **화면 쪽** (버튼 비활성화, 제출 토큰) 에서 한다. `subtract` 와 `add` 는 `sourceId` 가 NULL 이면 멱등이 없으므로 두 번 누르면 두 행이 된다.
- **미정 (사용자 결정 필요)**: 수동 차감을 되돌리는 `MANUAL_REVOKE` 를 둘지. 결정 문서는 `*_REVOKE` 를 이벤트 출처에 한정했다. 수동 조정은 반대 방향 수동 조정으로 되돌리는 것이 현재 설계다. 이 점을 M4 결정에 명시할지 질문이 필요하다.

### 6.5 기타 M5 영향

- **이중 회수**: 같은 지급을 회수하는 행은 `(*_REVOKE, sourceId, memberId)` 로 한 번만 가능하다. 글 삭제가 두 번 불리면 두 번째는 unique 위반이다. 회수 쪽도 `add` 와 같은 멱등 검사를 둬야 한다 (M4 구현 항목).
- **enum 추가**: `*_REVOKE` 값은 `PointSourceType` 에 추가되며 마이그레이션 1개에 들어간다 (결정 4). 화면의 라벨 맵과 `getHistory` 의 `sourceType` 필터 (`service.ts:144`) 가 새 값을 알아야 한다.
- **M4 overlap**: `[id]/points/page.tsx` 와 `PointAdjustForm.tsx` 는 M4 확정안 (prep2 §6.5) 에 없다. 라벨 맵 수정은 M5 단독으로 가능하다. `packages/point/src/service.ts` 는 M4 와 겹친다 (멱등 검사, 회수 함수) → M5 는 이 파일을 건드리지 않는다.

### 6.6 검증 상태와 미검증

- 결정은 HEAD 에 없고 M4 코드도 아직 없다. 위 내용은 **설계 기준 판단**이다. 실행 검증 아님.
- 미검증: 마이그레이션 실행 후 NULL 중복 허용 (PostgreSQL 기본 동작을 근거로만 판단), clamp 된 회수 행의 reason 문자열 형식, 이중 회수 시 unique 에러가 사용자에게 어떻게 보일지.
- 미확인: `design.md` 는 결정 반영 전 (sync 단계 작업, 결정 문서 9행).
- 사용자 결정 필요: (a) `MANUAL_REVOKE` 를 둘지, (b) 내역 화면에 `sourceId`/짝 표시를 넣을지.
