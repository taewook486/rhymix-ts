# lgp-002-m8-prep2 — SPEC-LEGACY-PARITY-002 M8(진입 경로·가드·감사) 사전 준비 (읽기 전용)

- 요청: moai → moai3. 기준 HEAD `117db70`.
- 대상: (1) `.moai/reports/legacy-parity-002-collab/lgp-002-m8-prep.md`(b1ca8a0 기준) 재확인, (2) 관리자 가드 전수 조사, (3) plan.md §M8 AC 별 시나리오 초안.
- 수행: `git show 117db70:<path>` · `git grep … 117db70` · `git ls-tree 117db70` 만 사용. 코드 수정·git 쓰기·앱/dev 서버·전체 테스트·DB 질의 없음. 작업 트리는 근거로 쓰지 않음.

---

## 0. 실행 명령과 실제 출력 (발췌)

```
$ git show 117db70:apps/web/app/admin/members/settings/page.tsx | cat -n | sed -n '31,41p'
  31  <h1>회원 설정</h1>
  33  <Link href="/admin/members/nickname-log"> 닉네임 변경 기록 →
  36  <Link href="/admin/members/denied-list"> 차단 관리 →
  39  <Link href="/admin/members/joinform"> 가입 양식 편집 →
$ git show 117db70:apps/web/components/admin/AdminSidebar.tsx | cat -n | sed -n '98,102p'
  98 회원 관리 /admin/members · 99 회원 그룹 · 100 회원 등록 · 101 회원 설정 · 102 포인트 /admin/site/points
$ git show 117db70:apps/web/app/admin/site/points/page.tsx | cat -n | sed -n '17,21p'
  18  <h1>사이트 포인트 설정</h1>   20  <PointConfigForm …/>
$ git show 117db70:apps/web/server/api/trpc.ts | cat -n | sed -n '96,133p'  (발췌)
  96  const auditLogger = t.middleware(… )    100-102 session?.user?.id 있을 때만
  107 target: ''   ← Slice E 에서 result 로부터 추출 예정
  130 export const protectedAdminProcedure = publicProcedure.use(requireAdmin).use(requireAdmin2FAIfEnabled).use(auditLogger);
  133 (chain)
$ git show 117db70:apps/web/server/api/routers/admin/admin-utils.ts | cat -n | sed -n '22,25p'
  24  * All mutations automatically write AdminLog entries via auditLogger middleware.
$ git show 117db70:apps/web/server/api/routers/admin/menu.ts | cat -n | sed -n '218,222p'
  218 actorId · 219 action: 'menu.reorder' · 220 target: `menu:${input.menuId}`   ← 수동 기록 패턴
$ git show 117db70:apps/web/server/api/routers/admin/index.ts | cat -n | grep -n "user:\|group:\|settings:\|terms:"
  66 user · 81 group · 82 settings · 88 terms   ← 전부 마운트됨
$ git show 117db70:apps/web/lib/auth/admin-guard.ts | cat -n | sed -n '23,30p;40,52p'
  23 assertAdminServerAction() → 30 assertAdminAccess(ctx)   (throw 계약)
  40 adminServerActionCheck() → {ok,session} | {ok:false,message}
  52 adminServerActionDenied() → string | null
$ git ls-tree -r --name-only 117db70 -- apps/web/app/admin/api | grep route.ts
  apps/web/app/admin/api/points/adjust/route.ts
  apps/web/app/admin/api/site/points/config/route.ts
$ git grep -n "prisma\.[a-zA-Z]*\.\(create\|update\|delete\|upsert\|deleteMany\|updateMany\|createMany\)\|tx\.\|\$transaction\|setSiteSetting(" 117db70 -- apps/web/app/admin/members apps/web/app/admin/api apps/web/app/admin/site/points ':!*.test.*'
  (출력 없음)
$ git grep -c "adminLog\|auditLog" 117db70 -- <prep §2 파일들>   (발췌, 파일별 로그 참조 수)
  boards/[mid]/{categories,extra-keys,feed,permissions}: 0
  pages/[instanceId]/edit/actions.ts: 3 · site/design/actions.ts: 1 · lib/admin/module-actions.ts: 0
  api/points/adjust/route.ts: 0 · api/site/points/config/route.ts: 0
$ git show 117db70:.moai/specs/SPEC-LEGACY-PARITY-002/acceptance.md | sed -n '239,300p'   (AC-MEMB-020~023 본문, §4 참조)
$ git show 117db70:.moai/specs/SPEC-MEMBER-PARITY-001/acceptance.md | grep "^| AC-"   → 5행
```

---

## 1. b1ca8a0 prep 주장 → 117db70 재확인

| 항목 (prep 위치) | b1ca8a0 주장 | 117db70 실측 | 판정 |
|---|---|---|---|
| 회원 설정 머리 링크 3개 (§1-1) | `page.tsx:33-41` | 33-41 (링크 3개: 닉네임 기록 · 차단 · 가입 양식) | **유효** |
| 약관·이메일 도메인·인증 로그 머리 링크 없음 (§1-1) | 없음 | 머리 링크에 없음. `#agreement` 탭 앵커만(탭 45-79) | **유효** |
| 인증 로그 라우트 없음 (§1-1) | 없음 | `apps/web/app/admin/members/auth-log` 는 HEAD 에 없음 (작업 트리에만 있음 — 근거에서 제외) | **유효** (단 작업 트리 상태는 다름, 아래 §5) |
| 포인트 화면 머리 링크 없음, 사이드바에만 (§1-2) | `AdminSidebar.tsx:102` | 102 유효. 포인트 페이지 `<h1>` 은 18행 (prep 의 17-18 과 일치) | **유효** |
| 가드·AdminLog 둘 다 없는 직접 쓰기 파일 0건 (§2-1) | 0건 | 직접 prisma 쓰기는 `members`·`api`·`site/points` 어디에도 0건 (§2 ③ 참조) | **유효** |
| `api/points/adjust`, `api/site/points/config` 는 AdminLog 없음 (§2-3) | 없음 | 로그 참조 0 · 가드 `adminServerActionCheck` 호출 있음 | **유효** |
| tRPC 경로는 auditLogger 로 AdminLog 기록 (§2-0) | "미들웨어 본문 미확인" | **확인됨**: `trpc.ts:96-120`, `protectedAdminProcedure` 체인 `:130-133`. 단 `target: ''` (`:107`) | **갱신**: "미확인" → 확인. 그리고 target 빈 값 |
| `caller.admin.*` 회원 파일은 인라인 가드 0 (§2-2 주의) | 인라인 0, IP·2FA 미확인 | 인라인 0 은 맞음. IP·2FA 는 `protectedAdminProcedure` 의 `requireAdmin`(`trpc.ts:34-42` → `enforceAdminAccessControl`) + `requireAdmin2FAIfEnabled`(`:59-62`) 로 **확인됨** | **갱신**: "미확인" → 확인 |
| `boards/[mid]/*` 4개 가드 있음·AdminLog 없음 (§2-1) | 가드 있음 | `assertAdminServerAction` 호출 있음, log 0 | **유효** (재확인은 카운트 수준, 줄번호는 미재확인) |
| `site/design/actions.ts` log 1건 (§2-1) | 있음 | log 1 | **유효** |
| SPEC-MEMBER-PARITY-001 AC 5개 (§3-1) | 5개 | `grep -c "^| AC-"` = 5 (AC-MPAR-001~005) | **유효** |

**폐기**: 없음 (핵심 주장은 모두 유효). 단 "미확인" 두 항목은 확인으로 바뀌었다.

---

## 2. 관리자 가드 전수 조사 (`apps/web/app/admin/members/**`)

### 2-0. 분류 기준

- **① `assertAdminServerAction` 직접 호출** — 파일 안에서 `assertAdminServerAction()` / `adminServerActionCheck()` 를 직접 부른다.
- **② `getServerCaller` → `caller.admin.*` (tRPC)** — 가드는 tRPC 프로시저의 `protectedAdminProcedure` 체인이 맡는다 (`requireAdmin` → `requireAdmin2FAIfEnabled` → `auditLogger`).
- **③ prisma 직접 쓰기 + 가드 없음** — 해당 없음 (§2-3 참조).

### 2-1. Server Action 파일별 export 함수 표

`호출` = 파일 안의 호출 줄. `프로시저` = 117db70 에서 확인한 tRPC 정의 줄과 종류.

| 파일 : export 함수 (줄) | 경로 | 호출 줄 | 프로시저 (정의 줄) | 프로시저 종류 |
|---|---|---|---|---|
| `[id]/actions.ts` : `updateMemberAction` (27) | ② | `:47` `getServerCaller` → `:48` `caller.admin.user.updateProfile` | `user.ts:603` | `protectedAdminProcedure` ✔ |
| `denied-list/actions.ts` : `addDeniedAction` (24) | ② | `:37-38` `caller.admin.user.deniedList.add` | `user.ts:855` (router 834) | `protectedAdminProcedure` ✔ |
| `denied-list/actions.ts` : `removeDeniedAction` (49) | ② | `:53-54` `…deniedList.remove` | `user.ts:889` | `protectedAdminProcedure` ✔ |
| `denied-list/actions.ts` : `removeDeniedFormAction` (71) | ② (위임) | `:72` `await removeDeniedAction(id)` | 위 `:889` | ✔ |
| `email-hosts/actions.ts` : `addEmailHostAction` (25) | ② | `:39-40` `…emailHost.add` | `user.ts:919` (router 899) | `protectedAdminProcedure` ✔ |
| `email-hosts/actions.ts` : `removeEmailHostAction` (51) | ② | `:55-56` `…emailHost.remove` | `user.ts:956` | `protectedAdminProcedure` ✔ |
| `email-hosts/actions.ts` : `removeEmailHostFormAction` (73) | ② (위임) | `:74` `await removeEmailHostAction(id)` | 위 `:956` | ✔ |
| `groups/actions.ts` : `createGroupAction` (36) | ② | `:53-54` `caller.admin.group.create` | `group.ts:88` | `protectedAdminProcedure` ✔ |
| `groups/actions.ts` : `updateGroupAction` (76) | ② | `:97-98` `caller.admin.group.update` | `group.ts:128` | `protectedAdminProcedure` ✔ |
| `groups/actions.ts` : `deleteGroupFormAction` (117) | ② (위임) | `:126` `await deleteGroupAction(id)` | 아래 | ✔ |
| `groups/actions.ts` : `deleteGroupAction` (130) | ② | `:134-135` `caller.admin.group.delete` | `group.ts:178` | `protectedAdminProcedure` ✔ |
| `groups/[id]/edit/page.tsx` : 인라인 `handleDelete` (`'use server'`, `:38`) | ② (위임) | `:39` `deleteGroupAction(groupId)` | `group.ts:178` | ✔ |
| `groups/[id]/edit/page.tsx` : 페이지 읽기 (`:30-31`) | ② (읽기) | `caller.admin.group.get` | `group.ts:55` | `protectedAdminProcedure` ✔ |
| `joinform/actions.ts` : `updateJoinFormAction` (18) | ② | `:22-23` `caller.admin.settings.updateJoinForm` | `settings.ts:777` | `protectedAdminProcedure` ✔ |
| `new/actions.ts` : `createUserAction` (34) | ② | `:50-51` `caller.admin.user.create` | `user.ts:372` | `protectedAdminProcedure` ✔ |
| `settings/actions.ts` : `updateSignupSettingsAction` (33) | ② | `:48-49` `…settings.updateSignup` | `settings.ts:273` | ✔ |
| `settings/actions.ts` : `updateDefaultSettingsAction` (80) | ② | `:104-105` `…settings.updateDefault` | `settings.ts:365` | ✔ |
| `settings/actions.ts` : `updateLoginSettingsAction` (127) | ② | `:142-143` `…settings.updateLogin` | `settings.ts:501` | ✔ |
| `settings/actions.ts` : `updateAgreementSettingsAction` (167) | ② | `:184-185` `…settings.updateAgreement` | `settings.ts:582` | ✔ |
| `settings/actions.ts` : `updateDesignSettingsAction` (205) | ② | `:218-219` `…settings.updateDesign` | `settings.ts:987` | ✔ |
| `settings/actions.ts` : `updateFeatureSettingsAction` (242) | ② | `:257-258` `…settings.updateFeature` | `settings.ts:694` | ✔ |
| `terms/actions.ts` : `upsertTermAction` (31) | ② | `:49` `terms.update` (`:52`) / `:54` `terms.create` | `terms.ts:79` / `:40` | `protectedAdminProcedure` ✔ |
| `terms/actions.ts` : `deleteTermAction` (68) | ② | `:79-80` `caller.admin.terms.delete` | `terms.ts:134` | `protectedAdminProcedure` ✔ |

라우터 마운트 확인 (`routers/admin/index.ts`): `user`(:66), `group`(:81), `settings`(:82), `terms`(:88) — 전부 마운트됨.

**①(인라인 `assertAdminServerAction`) 호출은 members 액션 파일에 0건.** 회원 쪽은 전부 ②. 게시판 쪽(`boards/[mid]/*`)만 ① 이다 (prep §2-1, D-7 패턴).

### 2-2. 요청하신 특정 파일 (email-hosts · joinform · new · terms · settings)

| 파일 | 경로 | 가드 근거 | 비고 |
|---|---|---|---|
| `email-hosts/actions.ts` | ② | `:39-40`, `:55-56` → `user.ts:919`, `:956` (protectedAdminProcedure) | 래퍼 `:73-75` 는 ② 에 위임 |
| `joinform/actions.ts` | ② | `:22-23` → `settings.ts:777` (protectedAdminProcedure) | 단일 액션 |
| `new/actions.ts` | ② | `:50-51` → `user.ts:372` (protectedAdminProcedure) | 회원 생성 |
| `terms/actions.ts` | ② | `:49-54`, `:79-80` → `terms.ts:40`, `:79`, `:134` (전부 protectedAdminProcedure) | 라우터 `terms` 마운트 확인 |
| `settings/actions.ts` | ② | `:48`, `:104`, `:142`, `:184`, `:218`, `:257` → `settings.ts:273,365,501,582,987,694` (전부 protectedAdminProcedure) | 6 액션, 전부 ② |

사용자가 요청한 "[id]·denied-list·groups 는 ② 경로" 판정도 유효하다 (§2-1).

### 2-3. ③ 후보 (prisma 직접 쓰기, 가드 없음)

**0건.** 근거:
- `git grep -n "prisma\.[a-zA-Z]*\.(create|update|delete|upsert|deleteMany|updateMany|createMany)|tx\.|\$transaction|setSiteSetting(" 117db70 -- apps/web/app/admin/members apps/web/app/admin/api apps/web/app/admin/site/points` → 출력 없음 (테스트 파일 제외).
- 참고: 이 검색은 패턴 기반이다. `prisma.$executeRaw` 같은 raw 쿼리나 다른 helper 이름은 잡지 못할 수 있다 (§5 미검증).

`api/**` 라우트 2개는 ③ 이 아니다 — 둘 다 ① (`adminServerActionCheck`) 가드가 있고 직접 쓰기한다. 다만 AdminLog 가 없다 (§3).

### 2-4. 두 부류의 가드 차이 (AC-MEMB-021 판정에 중요)

| 부류 | 가드 | 감사 로그 | 목표 값 |
|---|---|---|---|
| ② tRPC (members 액션 전부) | `requireAdmin` + IP/사이트잠금 + `requireAdmin2FAIfEnabled` | `auditLogger` 로 AdminLog 1건, **`target: ''`** (`trpc.ts:107`) | 비어 있음 → AC-MEMB-023 FAIL |
| ① 라우트 2개 (`api/points/adjust`, `api/site/points/config`) | `adminServerActionCheck` (`:14-17`, `:14-17`) | **없음** | AC-MEMB-023 FAIL |

→ AC-MEMB-021 검증 4 의 "모든 쓰기가 `getServerCaller()` 의 `admin.*` 프로시저 호출뿐" 은 members 에 대해 **충족**한다 (§2-1 전 행 ②). AC-MEMB-023 은 **지금 members 액션 전부와 라우트 2개 모두 실패**한다.

---

## 3. 감사 로그 (REQ-MEMB-023 / AC-MEMB-023) 현황

- `auditLogger` (`trpc.ts:96-120`): mutation 이고 성공했을 때만 AdminLog 생성. `target: ''` 고정 (`:107`). 주석: "Slice E 에서 result 로부터 추출" → 미구현.
- 수동 기록 패턴: `menu.ts:218-222` 가 `action`·`target: \`menu:${input.menuId}\`` 를 직접 쓴다. 이 SPEC 은 이 패턴과 중복 기록되지 않게 해야 한다 (plan §M8 기재).
- 기존 프로시저 소급 채움 금지 (spec.md:52, REQ-MEMB-023) → `auditLogger` 변경은 "지정된 프로시저만 target 공급" 방식이어야 한다.
- Server Action 직접 쓰기 (boards 4개, api 2개 등)는 AdminLog 가 없다 → M8 이 직접 기록해야 한다.

---

## 4. plan.md §M8 AC 별 시나리오 초안

plan §M8 (plan.md:? 기준 "### M8"): 대상 REQ-MEMB-020·021·022·023. AC 본문은 `acceptance.md:239-300` (117db70) 에서 확인.

### AC-MEMB-020 — 진입 경로 (REQ-MEMB-020)

| # | 시나리오 | 기대 | 현재 상태 (117db70) |
|---|---|---|---|
| 020-S1 | 회원 설정 머리에서 약관 링크 | `/admin/members/terms` 도달 | **없음** (`settings/page.tsx:33-41` 에 없음) → 추가 필요 |
| 020-S2 | 회원 설정 머리에서 이메일 도메인 링크 | `/admin/members/email-hosts` 도달 | **없음** → 추가 필요 |
| 020-S3 | 회원 설정 머리에서 인증 로그 링크 | `/admin/members/auth-log` 도달 | **없음**, 라우트도 HEAD 에 없음 (M8 이 만들 대상 아님 — 다른 M 에서 만든다고 가정, §5) |
| 020-S4 | 포인트 화면에서 포인트 목록 링크 | 목록 화면 도달 | 목록 화면 없음 (M5 의존) |
| 020-S5 | 포인트 화면에서 게시판별 포인트 링크 | 게시판별 화면 도달 | 없음 (M5 의존) |
| 020-S6 | 회원 상세 도달 | `/admin/members/[id]` | 존재 (`members/[id]/`) |
| 020-S7 | 사이드바 NAV 변경 없음 | `git diff <base>..HEAD -- apps/web/components/admin/AdminSidebar.tsx` 출력 없음 | 현재 변경 없음 — 링크는 **페이지 안에서** 추가해야 한다 |

검증 명령 (AC 문서 그대로): `grep -rn -E "admin/members/(terms|email-hosts|auth-log)" apps/web/app apps/web/components --include=*.tsx` — 각 경로가 자기 디렉터리 밖에 1건 이상.

### AC-MEMB-021 — 관리자 가드 (REQ-MEMB-021)

시나리오 세 세션: (a) 일반 회원, (b) 2FA 미인증 관리자, (c) 2FA 인증 관리자. 요청 단위로 M8 이 추가·변경한 표면에 호출.

| # | 대상 | 기대 (a)(b) | 기대 (c) | 현재 상태 |
|---|---|---|---|---|
| 021-S1 | 라우트 `api/points/adjust` POST | 403, 상태 불변 | 성공 | 가드 있음 (`:14-17`). 테스트 `route.test.ts` 존재 (AC 문서 명시) |
| 021-S2 | 라우트 `api/site/points/config` POST | 403 | 성공 | 가드 있음. `route.test.ts` 존재 |
| 021-S3 | members 액션 (②) 예: `createUserAction` | tRPC `FORBIDDEN`/`UNAUTHORIZED`, 상태 불변 | 성공 | tRPC 체인 적용 (§2-1). 요청 단위 테스트는 **없음** → 추가 필요 |
| 021-S4 | 새로 만드는 M8 표면 (AdminLog 공용 함수 등) | 동일 | 동일 | 해당 없음 (신규) |
| 021-S5 | 방문자 경로 `app/api/files/**` 에 가드 추가 금지 | diff 에 가드 호출 0건 | — | 검증 명령으로 확인 |

검증 명령 (AC 문서):
- 2: `find apps/web/app/admin/api -name route.ts | xargs grep -L -E "adminServerActionCheck|assertAdminServerAction"` → **현재 출력 없음** (두 라우트 모두 가드 있음). 회귀 기준선으로 유지.
- 3: 새·변경 tRPC 프로시저가 `protectedAdminProcedure` 인지 — `grep -nE "\b(publicProcedure|protectedProcedure)\b"` 를 해당 라우터 파일에 돌린다. 이 검사는 `protectedAdminProcedure` 를 잡지 않는다 (단어 경계).
- 4: members 액션은 ② 이므로 `assertAdminServerAction|adminServerActionCheck` grep 은 **0건이 정상**. 코드 리뷰로 "쓰기가 `caller.admin.*` 뿐" 을 progress.md 에 파일별 기록해야 한다 (§2-1 표가 그 초안이다).
- 5: `git diff <base>..HEAD -- apps/web/app/api/files | grep -E "^\+.*(adminServerActionCheck|assertAdminServerAction)"` → 0건.

**갭**: AC-021 의 요청 단위 3케이스 테스트 파일 목록이 plan 에 없다. members 액션 19개 (§2-1) 전부에 (a)(b)(c) 테스트를 만들면 과다하다. 대표 조합 (예: 액션 종류별 1개, 또는 ① 과 ② 각 1개) 으로 줄일지 결정이 필요하다 — **사용자/오케스트레이터 결정 사항**.

### AC-MEMB-022 — 고유 기능 보존과 선행 SPEC 재검증 (REQ-MEMB-022)

| # | 시나리오 | 검증 |
|---|---|---|
| 022-S1 | 기존 화면 동작 유지: `denied-list`, `email-hosts`, `settings/social`, `members/new`, `groups/[id]/edit`, `terms` | `pnpm vitest run apps/web/app/admin/members` (기존 테스트) |
| 022-S2 | 비밀번호 재설정은 여전히 무조건 세션 무효화 | `grep -n "revokeAllSessions" packages/auth/src/password-reset.ts` 1건 이상 |
| 022-S3 | 로그인 실패 응답 단일 형태 유지 | `packages/auth/src/login.test.ts` 기존 테스트 통과 |
| 022-S4 | SPEC-MEMBER-PARITY-001 AC-MPAR-001~005 재통과 | §3 아래 표 |

AC-MPAR 재실행 목록 (117db70 `acceptance.md` 확인):

| AC | 검증 방법 (acceptance.md) |
|---|---|
| AC-MPAR-001 | Manual: 사이드바 확인 → 링크 클릭 → 페이지 접속 |
| AC-MPAR-002 | Unit: `admin.user.list` 정렬 파라미터 테스트 + Integration: 헤더 클릭 → 정렬 |
| AC-MPAR-003 | Unit: `admin.user.list` groupId 테스트 + Integration: 그룹 선택 → 필터 |
| AC-MPAR-004 | Unit: 검색 대상 필드별 매칭 + Integration: 검색 대상 선택 + 검색어 → 결과 |
| AC-MPAR-005 | Unit: bulk 삭제 프로시저 테스트(트랜잭션, AuditLog) + Integration: 다중 선택 → 삭제 → status/AuditLog |

`AC-MPAR-005` 의 bulk 프로시저 후보: `user.ts:458` `bulk: protectedAdminProcedure` (이름만 확인, 본문 미확인 — §5).

### AC-MEMB-023 — 관리자 감사 기록 (REQ-MEMB-023)

시나리오 (작업마다 `admin_logs` 1건, `actorId` = admin id, `target` 비어 있지 않음, `diff` 에만 있으면 FAIL):

| # | 작업 | 기대 `target` | 현재 (117db70) |
|---|---|---|---|
| 023-S1 | 인증 로그 기간 삭제 | `auth-log` | 라우트·프로시저 HEAD 에 없음 → **N/A (작업 트리에만 있음)** |
| 023-S2 | 닉네임 기록 기간 삭제 | `nickname-log` | 프로시저 미확인 (`user.ts` nickname 관련 `:510` 등은 갱신, 본문 미확인) → 미확인 |
| 023-S3 | 회원 정보 수정 (비밀번호 재설정 포함) | `user:<id>` | `updateMemberAction` → `user.updateProfile` (②): `target: ''` → **FAIL** |
| 023-S4 | 일괄 그룹 배정 | 표 값 (spec.md 표) | 미확인 (프로시저 본문 미확인) |
| 023-S5 | 회원 포인트 조정 `POST /admin/api/points/adjust` | 표 값 | 라우트에 로그 0 → **FAIL** |
| 023-S6 | 사이트 포인트 설정 `POST /admin/api/site/points/config` | `settings:…` 표 값 | 로그 0 → **FAIL** |
| 023-S7 | 게시판별 포인트 저장 (값 바꾼 게시판 1개만) | `board:…` 표 값 | 화면 없음 (M5) |
| 023-S8 | 회원 기능 토글 저장 | `settings:…` | `updateFeatureSettingsAction` (②): `target: ''` → **FAIL** |
| 023-S9 | 로그인 설정 저장 | `settings:…` | `updateLoginSettingsAction` (②): `target: ''` → **FAIL** |
| 023-S10 | 어떤 `target`·`diff` 에도 비밀번호 평문·해시 없음 | `redactSensitive` 적용 (`trpc.ts:82-94`: `/password|secret|token|key/i`) | 마스킹은 이미 있음 → 확인만 |
| 023-S11 | 가드·검증 거부 시 감사 행 없음 | 행 0건 | `auditLogger` 는 성공 시만 기록 (`trpc.ts:96-120`) → 충족 |

- spec.md 표 (target 형식 `user:<id>`·`settings:<구역>`, D2-1) 의 나머지 행 전체는 이번에 읽지 않았다 (§5).

---

## 5. 미검증 항목 (Gaps)

- `removeDeniedFormAction`·`removeEmailHostFormAction`·`deleteGroupFormAction` 은 본문 줄만 읽었다. `removeDeniedAction` 등에 위임하는 것은 확인했지만, 위임 함수 외에 다른 로직이 있는지는 미확인.
- `user.ts:458` `bulk`, `user.ts:510` `updateNickname` 의 **본문** 은 미확인 (이름과 procedure 종류만). AC-MPAR-005 의 bulk 삭제 여부와 AC-MEMB-023 S2·S4 의 target 값은 본문 확인 후 확정.
- `trpc.ts` `enforceAdminAccessControl` / `enforceAdmin2FA` 의 **본문**은 미확인 (이름과 호출 줄만). 2FA 판정 로직이 실제로 동작하는지는 이번 범위 밖.
- `requireAdmin2FAIfEnabled` 는 `enforceAdmin2FA(ctx)` 를 호출하지만 그 결과가 실패일 때의 응답 코드는 미확인.
- prisma 쓰기 검색은 패턴 기반이다. `$executeRaw`, `$queryRaw` 를 통한 쓰기, 외부 helper 함수를 통한 쓰기는 검색 범위 밖일 수 있다 (③ 0건 판정의 한계).
- `boards/[mid]/*` 와 `pages/[instanceId]/edit/actions.ts` 의 줄번호는 prep 값을 그대로 썼다 (①/② 판정은 카운트 기반).
- `apps/web/app/admin/members/auth-log` 는 HEAD 에 없고 작업 트리에 untracked 로 있다. 이 파일은 근거로 쓰지 않았다. 작업 트리 상태와 HEAD 가 다르므로 M8 시작 시 확인 필요.
- `AdminSidebar.test.tsx` 와 `settings/page.test.tsx` 가 머리 링크 추가에 영향을 받는지 미확인.
- 테스트 실행 결과 (AC-MEMB-021·022 의 `pnpm vitest` 등) — 실행하지 않음 (금지 조건).

---

## 6. 사용자 결정이 필요한 항목 (내가 정하지 않음)

1. AC-MEMB-021 의 요청 단위 테스트 범위 — 19개 액션 전부 vs 대표 조합 (§4 AC-021 갭).
2. AC-MEMB-023 의 `target` 공급 방식 — spec.md 가 정한 (a) 프로시저 meta vs (b) 경로별 해석기 중 선택은 run-phase 몫 (plan §M8 기재). 이 점은 orchestrator 결정 사항.
3. `auth-log` 링크(AC-020-S3)의 라우트 존재 여부 — 작업 트리에만 있다. 어느 M 에서 HEAD 에 들어가는지 확인 필요.
