# lgp-002-m8-prep — SPEC-LEGACY-PARITY-002 M8 사전 조사 (읽기 전용)

- 요청: card `002-M8-prep` (moai → moai3)
- 기준: HEAD `b1ca8a0` (`git rev-parse --short HEAD` 실측). `git show HEAD:` / `git grep HEAD` / `git ls-tree HEAD` 만 사용.
- 수행: 파일 수정·git 쓰기·테스트·빌드·서버 실행 없음.

---

## 1. 머리 링크 렌더 위치와 현재 목록

### 1-1. 회원 설정 화면 (`/admin/members/settings`)

- 렌더 위치: `apps/web/app/admin/members/settings/page.tsx:28-43`
  - `:29` 래퍼 `<div>`, `:31` 제목 `회원 설정`, `:32` 링크 묶음 `<div className="flex gap-4">`.
- 현재 링크 3개 (`page.tsx:33-41`):

| 라벨 | href | 위치 |
|---|---|---|
| 닉네임 변경 기록 → | `/admin/members/nickname-log` | `page.tsx:33-35` |
| 차단 관리 → | `/admin/members/denied-list` | `page.tsx:36-38` |
| 가입 양식 편집 → | `/admin/members/joinform` | `page.tsx:39-41` |

- 탭 네비게이션(머리 링크 아님): `page.tsx:45-79` 에 `#default`, `#signup`, `#login`, `#agreement`(라벨 `약관 설정`, `:67-70`), `#feature`, `#design` 앵커.
- **요청하신 "약관 · 이메일 도메인 · 인증 로그" 는 머리 링크에 없다.**
  - 약관: 탭 앵커(`#agreement`)로만 있고, 약관 편집 화면 `/admin/members/terms` 로 가는 링크는 settings 페이지에 없다.
  - 이메일 도메인: 라우트 `apps/web/app/admin/members/email-hosts/page.tsx` 가 존재하지만 settings 머리에서 링크되지 않는다 (`git grep` 결과 `email-hosts` 링크는 `email-hosts/page.tsx` 내부 탭 3개뿐).
  - 인증 로그: `/admin/members/auth-log` 등 해당 라우트·링크가 HEAD 에 없다 (`git grep "auth-log|authlog|인증 로그"` 에서 관리자 페이지 링크 0건. 레거시 대응표 `.moai/reports/legacy-parity-verdicts/lgp-002-member.md:22` 도 "대응 없음" 으로 기록).

### 1-2. 포인트 화면 (`/admin/site/points`)

- 페이지 자체에는 머리 링크가 없다. `apps/web/app/admin/site/points/page.tsx:17-21` 은 `<h1>사이트 포인트 설정</h1>` + `<PointConfigForm>` 만 있다.
- 포인트 메뉴 링크는 **사이드바에만** 있다: `apps/web/components/admin/AdminSidebar.tsx:102` `{ href: '/admin/site/points', label: '포인트', icon: Target }` (`회원` 섹션 블록 `:98-102`).
- 회원 섹션 사이드바 항목 (`AdminSidebar.tsx:98-102`): `/admin/members` 회원 관리, `/admin/members/groups` 회원 그룹, `/admin/members/new` 회원 등록, `/admin/members/settings` 회원 설정, `/admin/site/points` 포인트.
- 결론: 포인트 화면 머리 링크 자리는 HEAD 에 존재하지 않는다. 새로 만든다면 `page.tsx:17-18` 의 `<h1>` 옆 영역이 해당 위치다.

---

## 2. tRPC 를 거치지 않는 관리자 상태 변경 경로 (전수)

### 2-0. 전제 (판정 기준)

- **tRPC 경로의 AdminLog**: `apps/web/server/api/routers/admin/admin-utils.ts:24` 주석 — "All mutations automatically write AdminLog entries via auditLogger middleware" (`protectedAdminProcedure`). 즉 `caller.admin.*` 를 부르는 Server Action 은 AdminLog 가 **미들웨어로** 남는다. 단 미들웨어 본문은 이번에 읽지 않았다(미확인).
- **Server Action 직접 쓰기**: 파일 안에서 `prisma.*.update/create/delete/upsert` 또는 `setSiteSetting` 등을 직접 호출하는 것. 이 경우 AdminLog 가 **남지 않는다**(파일 내 `adminLog`/`auditLog` 참조 0건 — 아래 표의 `log` 열).
- 가드 열은 파일 본문에서 호출하는 함수 이름 기준이다. 가드 호출이 없는 `caller.admin.*` 경로는 tRPC `protectedAdminProcedure` 에 의존한다 (IP·2FA 포함 여부는 미확인).

### 2-1. `'use server'` 액션 — 직접 쓰기 경로 (tRPC 우회)

| 파일 | 쓰는 대상 (직접 prisma/setSiteSetting) | 가드 | AdminLog | 구분 |
|---|---|---|---|---|
| `apps/web/app/admin/boards/[mid]/categories/page.tsx` | 게시판 카테고리 (2건) | `assertAdminServerAction` | 없음 | 게시판 |
| `apps/web/app/admin/boards/[mid]/extra-keys/page.tsx` | 추가 입력 키 (2건) | `assertAdminServerAction` | 없음 | 게시판 |
| `apps/web/app/admin/boards/[mid]/feed/page.tsx:53-74` | `tx.board.update({ feedConfig })` | `assertAdminServerAction` (`:57`) | 없음 | 게시판 |
| `apps/web/app/admin/boards/[mid]/permissions/page.tsx:74-96` | `prisma.board.update({ permissions })` | `assertAdminServerAction` (`:78`) | 없음 | 게시판 |
| `apps/web/app/admin/pages/[instanceId]/edit/actions.ts` | 페이지 모듈 (3건) | `adminServerActionCheck` | 있음 (3) | 기타 |
| `apps/web/app/admin/site/design/actions.ts` | 디자인 설정 (6건) | `adminServerActionCheck` | 있음 (1) | 사이트 |
| `apps/web/lib/admin/module-actions.ts` | 모듈 (1건) | `adminServerActionCheck` | 없음 | 기타 |

- 위 표에서 **가드·AdminLog 둘 다 없는 직접 쓰기 파일은 0건**이다. 다만 게시판 4개 파일(카테고리·추가키·feed·permissions)은 가드는 있으나 AdminLog 가 없다.

### 2-2. `'use server'` 액션 — `caller.admin.*`(tRPC) 경유 (회원·설정 포함)

가드 열은 파일 내 명시 호출이 없음을 뜻하며, 가드는 tRPC `protectedAdminProcedure` 에 의존한다. AdminLog 는 auditLogger 미들웨어 경유(미확인).

| 파일 | 회원/포인트 관련 | 직접 가드 호출 | AdminLog 경로 |
|---|---|---|---|
| `apps/web/app/admin/members/settings/actions.ts` | **회원 — 예** (가입·기본·로그인·약관·기능·디자인 6종 `caller.admin.settings.*`) | 없음 | tRPC auditLogger |
| `apps/web/app/admin/members/terms/actions.ts` | **회원 — 예** (약관 CRUD 3종) | 없음 | tRPC |
| `apps/web/app/admin/members/denied-list/actions.ts` | **회원 — 예** (차단 목록 2종) | 없음 | tRPC |
| `apps/web/app/admin/members/email-hosts/actions.ts` | **회원 — 예** (이메일 도메인 2종) | 없음 | tRPC |
| `apps/web/app/admin/members/groups/actions.ts` | **회원 — 예** (그룹 3종) | 없음 | tRPC |
| `apps/web/app/admin/members/groups/[id]/edit/page.tsx` | **회원 — 예** (1종) | 없음 | tRPC |
| `apps/web/app/admin/members/joinform/actions.ts` | **회원 — 예** (1종) | 없음 | tRPC |
| `apps/web/app/admin/members/new/actions.ts` | **회원 — 예** (회원 생성 1종) | 없음 | tRPC |
| `apps/web/app/admin/addons/actions.ts` | 기타 | `adminServerActionCheck` | 쓰기 호출 없음 |
| `apps/web/app/admin/comments/declared/actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/documents/config/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/documents/declared/actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/domains/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/files/settings/actions.ts` | 기타 (tRPC 3) | 없음 | tRPC |
| `apps/web/app/admin/layout-actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/menu/actions.ts` | 기타 (tRPC 7) | 없음 | tRPC |
| `apps/web/app/admin/modules/actions.ts` | 기타 (tRPC 3) | 없음 | tRPC |
| `apps/web/app/admin/polls/actions.ts` | 기타 (tRPC 3) | `adminServerActionCheck` | tRPC |
| `apps/web/app/admin/polls/config/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/advanced/actions.ts` | 기타 (tRPC 3) | 없음 | tRPC |
| `apps/web/app/admin/settings/async/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/communication/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/debug/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/notification/actions.ts` | 기타 (tRPC 3) | 없음 | tRPC |
| `apps/web/app/admin/settings/security/actions.ts` | 기타 (tRPC 3) | 없음 | tRPC |
| `apps/web/app/admin/settings/seo/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/sitelock/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/spamfilter/block/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/spamfilter/captcha/actions.ts` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/settings/spamfilter/ip/actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/settings/spamfilter/words/actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/site/layouts/instances/actions.ts` | 기타 (tRPC 2) | 없음 | tRPC |
| `apps/web/app/admin/system/cache/page.tsx` | 기타 (tRPC 1) | 없음 | tRPC |
| `apps/web/app/admin/site/mail/actions.ts` | 기타 (쓰기 없음) | `adminServerActionCheck` | — |
| `apps/web/app/admin/tags/actions.ts` | 기타 (쓰기 없음) | `adminServerActionDenied` | — |
| `apps/web/app/admin/widgets/actions.ts` | 기타 (쓰기 없음) | `adminServerActionDenied` | — |
| `apps/web/lib/auth/admin-actions.ts` | 기타 (쓰기 없음) | `adminServerActionCheck` | — |
| `apps/web/lib/theme/admin-actions.ts` | 기타 (쓰기 없음) | `assertAdminServerAction` | — |

- 주의: `caller.admin.*` 파일 중 회원 관련 8개는 인라인 가드 호출이 0이다. 게시판 인라인 액션(D-7 패턴)과 달리 `assertAdminServerAction` 을 직접 부르지 않는다. 이것이 IP·2FA 를 포함한 보호를 받는지는 tRPC 미들웨어를 읽어야 확정되며 이번에 확인하지 않았다(미확인).
- `apps/web/lib/auth/actions.ts`, `apps/web/lib/auth/auth-state.ts` 는 `'use server'` 이지만 관리자 상태 변경이 아니므로(로그인 등) 표에서 제외했다.

### 2-3. `apps/web/app/admin/api/**/route.ts` 쓰기 경로

| 라우트 | 메서드 | 가드 | 쓰는 대상 | AdminLog | 구분 |
|---|---|---|---|---|---|
| `apps/web/app/admin/api/points/adjust/route.ts:13-50` | POST | `adminServerActionCheck` (`:14-17`, 실패 403) | `PointService.add/subtract` 로 회원 포인트 잔액 변경 (`:34-49`) | **없음** (파일 내 로그 호출 0) | **회원/포인트** |
| `apps/web/app/admin/api/site/points/config/route.ts:13-30` | POST | `adminServerActionCheck` (`:14-17`) | `setSitePointConfig` → `sitePointConfig.upsert` (`:21`) | **없음** | **포인트** |

- `api/**/route.ts` 는 이 둘뿐이다 (`git ls-tree` 결과). GET 핸들러는 없다.
- 두 라우트 모두 AdminLog 가 **없다**. tRPC 미들웨어를 타지 않기 때문이다. M8 에서 "관리자 변경은 AdminLog 를 남긴다" 를 검증하려면 이 두 경로가 대상이다.
- `points/adjust` 는 `route.test.ts` 가 있다 (`apps/web/app/admin/api/points/adjust/route.test.ts`).

### 2-4. 회원·포인트 관련 경로 요약 (별도 표시)

| 경로 | 종류 | 가드 | AdminLog |
|---|---|---|---|
| `members/settings/actions.ts` (6 액션) | Server Action → tRPC | 인라인 없음(tRPC 의존, 미확인) | tRPC 미들웨어 경유(미확인) |
| `members/terms/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/denied-list/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/email-hosts/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/groups/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/groups/[id]/edit/page.tsx` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/joinform/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `members/new/actions.ts` | Server Action → tRPC | 인라인 없음 | tRPC 경유 |
| `api/points/adjust/route.ts` | Route POST, 직접 PointService | `adminServerActionCheck` | **없음** |
| `api/site/points/config/route.ts` | Route POST, 직접 Prisma | `adminServerActionCheck` | **없음** |

---

## 3. SPEC-MEMBER-PARITY-001 수용 기준과 M8 재실행 검증

### 3-1. 수용 기준 위치

- 파일: `.moai/specs/SPEC-MEMBER-PARITY-001/acceptance.md` (HEAD). 같은 디렉터리에 `spec.md`, `plan.md`, `progress.md`.
- 표 행 수: `grep -c "^| AC-"` = **5**. ID: `AC-MPAR-001` ~ `AC-MPAR-005`.

| AC | 요구 | 명시된 검증 방법 (acceptance.md) |
|---|---|---|
| AC-MPAR-001 (`:10`) | 사이드바 "회원" 섹션 "포인트" → `/admin/site/points` | Manual: 사이드바 확인 → 클릭 → 접속 |
| AC-MPAR-002 (`:11`) | 회원 목록 정렬 5개 컬럼, 토글, 활성 표시 | Unit: `admin.user.list` 정렬 테스트 + Integration |
| AC-MPAR-003 (`:12`) | 그룹 필터, AND 조합 | Unit: `admin.user.list` groupId + Integration |
| AC-MPAR-004 (`:13`) | 검색 대상 6개 필드, 제외 항목 | Unit: 필드별 매칭 + Integration |
| AC-MPAR-005 (`:14`) | 체크박스·일괄 soft delete·AuditLog | Unit: bulk 삭제 프로시저(트랜잭션, AuditLog) + Integration |

### 3-2. 관련 테스트 파일 (HEAD)

- `apps/web/server/api/routers/admin/user.test.ts` — 직접 참조 존재. `:137` describe `admin.user tRPC router (Slice E-5)`, `:184` `SPEC-MEMBER-PARITY-001 REQ-MPAR-012~015` (검색 대상 userId), `:196` `MPAR-LASTLOGIN-001`, `:240` `MPAR-LASTLOGIN-002`.
- `apps/web/components/admin/AdminSidebar.test.tsx` — AC-MPAR-001 의 사이드바 항목은 Manual 로 명시되어 있으나 파일이 존재한다. 포인트 링크 assertion 포함 여부는 미확인.
- `apps/web/app/admin/members/page.tsx`, `MemberTable.tsx` — 구현 쪽 참조 (`MPAR`), 테스트 파일은 `apps/web/app/admin/members/page.test.tsx` 로 존재.
- AC-MPAR-005 의 bulk 삭제 테스트: 파일 경로를 찾지 못했다. `git grep "bulk\|soft delete"` 로 추가 확인이 필요하다(미확인).

### 3-3. M8 에서 재실행해야 할 검증 명령 (읽기 기준 제안)

루트 `package.json:16` `"test": "vitest run"`, 설정은 루트 `vitest.config.ts`. 파일 단위로 좁혀 실행하는 것을 제안한다(실행은 이번 조사에서 하지 않음).

```
pnpm vitest run apps/web/server/api/routers/admin/user.test.ts
pnpm vitest run apps/web/components/admin/AdminSidebar.test.tsx
pnpm vitest run apps/web/app/admin/members/page.test.tsx
pnpm vitest run apps/web/app/admin/members/settings/default-tab.test.tsx
pnpm vitest run apps/web/app/admin/members/terms/actions.test.ts
pnpm vitest run apps/web/app/admin/members/groups/actions.test.ts
pnpm vitest run apps/web/app/admin/members/nickname-log/page.test.tsx
pnpm vitest run apps/web/app/admin/members/denied-list/page.test.tsx
pnpm vitest run apps/web/app/admin/api/points/adjust/route.test.ts
pnpm vitest run apps/web/app/admin/api/site/points/config/route.test.ts
```

- 포인트 관련 검증: `apps/web/app/admin/api/site/points/config/route.test.ts` 와 `points/adjust/route.test.ts` 가 존재한다.
- 주의: `vitest run` 의 위치 인자는 글롭이 아니라 경로 정규식이다. 실행 전 항목 수를 세어 0건 매칭이 아님을 확인할 것(메모리 `feedback-verify-command-matched-what-you-meant` 과 동일 주의).
- 전체 스위트 재실행은 메모리 기록상 WSL2 에서 시간이 크게 걸린다(`feedback-wsl2-jsdom-environment-slow`). 범위 실행을 우선 권장.

---

## 미확인 (Gaps)

1. tRPC `protectedAdminProcedure` / `auditLogger` 미들웨어 본문 미확인 — IP·2FA 포함 여부, AdminLog 기록 범위 모두 미검증. 2-2 의 "tRPC 경유 AdminLog" 판정은 `admin-utils.ts:24` 주석에 근거한 것이다.
2. `apps/web/app/admin/pages/[instanceId]/edit/actions.ts` 와 `site/design/actions.ts` 의 AdminLog 호출 3건·1건이 실제 어떤 쓰기를 기록하는지 미확인.
3. AC-MPAR-005 bulk 삭제 테스트 파일 위치 미확인.
4. `AdminSidebar.test.tsx` 의 포인트 링크 assertion 유무 미확인.
5. 머리 링크 표는 `page.tsx` 정적 읽기 결과이며, 조건부 렌더(권한·설정 값에 따른 분기)가 있는지는 전체 JSX 를 끝까지 보지 않았다(`page.tsx:28-43` 범위 기준).

---

## 후속: 미확인 1번 해소 (tRPC 미들웨어 본문, HEAD 기준)

- `apps/web/server/api/trpc.ts:130-133`: `protectedAdminProcedure = publicProcedure.use(requireAdmin).use(requireAdmin2FAIfEnabled).use(auditLogger)`
- `requireAdmin` (`trpc.ts:34-41`): IP·사이트락 강제 (기본 비활성 시 no-op, 조회 실패 시 fail-open 주석 `:37`).
- `requireAdmin2FAIfEnabled` (`trpc.ts:59-62`): `enforceAdmin2FA(ctx)` 호출 후 `next()`. 2FA 미완료 시 FORBIDDEN (주석 `:45-49`).
- `auditLogger` (`trpc.ts:96-`): `type === 'mutation' && result.ok` 일 때만 `ctx.prisma.adminLog.create` (`:99-103`), `ip: ctx.ip` 기록 (`:110`). 실패는 best-effort로 console.error (`:115-117`).
- 판정: `caller.admin.*` 경로(회원 설정 6종 포함)는 **IP/사이트락 + 2FA + 성공한 mutation의 AdminLog** 를 모두 거친다. 2-2 표의 "tRPC 경유" 판정이 코드로 확정되었다.
- 남은 주의: auditLogger 는 성공한 mutation 만 기록하므로 실패 시도는 AdminLog 에 없다. 또한 `Server Action → caller` 경로는 `assertAdminServerAction` 을 부르지 않으므로 가드 위치는 tRPC 미들웨어 하나다.
