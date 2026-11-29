# lgp-002-m2-review — SPEC-LEGACY-PARITY-002 M2 대조 검토 (읽기 전용)

- 요청: card `002-M2-review` (moai → moai3)
- 대상: **작업 트리** `git diff HEAD` + 신규 파일 (moai2 작업분). 수정·git 쓰기·테스트·빌드·서버 실행 없음.
- 기준: `.moai/specs/SPEC-LEGACY-PARITY-002/spec.md` REQ-MEMB-001~007, `design.md` D3·D6, `acceptance.md` AC-MEMB-001~007
- 범위 참고: HEAD 는 `b1ca8a0`. 작업 트리 변경 파일 17개(`git diff HEAD --stat`) + 미추적 신규 파일 (`apps/web/app/admin/members/[id]/{page.tsx,MemberEditForm.tsx,actions.ts,actions.test.ts,page.test.tsx}`, `apps/web/server/api/routers/admin/user.update-profile.test.ts`, `packages/auth/src/tx.ts`).

---

## 0. 요약

| 심각도 | 건수 | 항목 |
|---|---|---|
| 중요 (important) | 3 | (A) REQ-004 비밀번호 정책 미적용 · (B) REQ-007 사이트 시간대 출처가 spec 과 다름 · (C) 제한 회원 로그인의 응답 **시간차** |
| 낮음 (nit / 테스트) | 4 | 원자성 테스트가 mock 기반 · 자동 로그인 제한 테스트가 판정 함수를 mock · 가드 방식이 D-7 패턴과 다름(기존 회원 액션과는 일치) · 기존 `admin.user.get` 의 해시 노출(신규 아님) |

AC 누락: AC-MEMB-001~007 모두 대응 테스트가 있다. 단 AC-MEMB-004 의 "현재 비밀번호 정책" 부분은 테스트가 없다(A 참조).

---

## 1. REQ 별 충족 표 (file:line, 작업 트리)

| REQ | 충족 코드 | 충족 테스트 | 판정 |
|---|---|---|---|
| **REQ-MEMB-001** 상세 진입 (식별·상태·관리자·그룹·가입일·마지막 로그인·IP·포인트·이력/닉네임 링크) | `admin/user.ts` `getProfile` (프로시저, 조회 필드 `:272-333` 근방), `members/[id]/page.tsx:37-84` (`dl`, 포인트 이력 링크 `:61`, 닉네임 로그 링크 `:65`), 목록 행 링크 `components/MemberTable.tsx` (diff `+` 행: `/admin/members/${user.id}`) | `page.test.tsx:63`(식별·상태·IP·포인트), `:81`(이력·닉네임 링크), `user.update-profile.test.ts` G-1 | **충족** |
| **REQ-MEMB-002** 한 번에 저장 (아이디·이메일·이름·닉네임·상태·관리자·그룹·쪽지 수신·추가 항목) | `user.ts` `updateProfile` `:566-752` (입력 스키마 `UpdateProfileInputSchema`), `members/[id]/actions.ts:44-75` (FormData 변환), `MemberEditForm.tsx` 필드 `:81-204` | `user.update-profile.test.ts` P-1 (`:168`), P-1b, P-1c, `actions.test.ts:46`(변환), `page.test.tsx:89`(추가 항목 입력 칸) | **충족** |
| **REQ-MEMB-003** 전체 거부·부분 저장 없음·실패 필드 보고 | 검증 단계 쓰기 없음 `user.ts:597-654` (중복 `:600-613`, 닉네임 정책·허용 `:614-628`, 그룹 `:630-639`, 추가 항목 `:641-650`). 검증 실패 시 `return` 으로 종료 `:652-654`. 쓰기 단계 단일 `$transaction` `:685-735`. 경쟁 상태는 P2002 로 `:741-747` (unique 제약 `schema.prisma:321-332` 확인) | P-1c `:213`, P-2d `:237`, P-2e `:245`, P-2g `:262`, P-2h `:270`, P-6c `:373` | **충족** (아래 2절 참조, 원자성 증명은 약함 — 낮음 항목 1) |
| **REQ-MEMB-004** 비밀번호: 정책 하에서 해시 저장 + 세션 전부 무효화 | 해시 `user.ts:674-678` (`hashPassword`, argon2id), 세션 무효화 `:731-734` (`revokeAllSessions`, 같은 `tx`). 화면 `MemberEditForm.tsx:208-222` (빈 칸·`autoComplete="new-password"`, 안내) | P-3 `:278`, P-3b `:300`, `page.test.tsx:104` | **부분 충족** — **정책 검사 없음** (중요 A) |
| **REQ-MEMB-005** 모든 편집에 관리자 감사 기록 + 닉네임 변경 기록(저장 설정 따름) | 감사: `protectedAdminProcedure` 의 `auditLogger`(`trpc.ts:130-133`, 성공 mutation 만). 닉네임 기록 `user.ts:711-719` (`saveChangeLog` 가드), 같은 `tx` | P-4 `:309`, P-4b `:320` | **충족** (대상 열 `user:<id>` 는 D6 대로 M8 몫, `auditLogger` 는 아직 빈 문자열) |
| **REQ-MEMB-006** 마지막 관리자 보호·경로 단일화 (상태·관리자 여부를 기존 함수로만) | `user.ts:687-704` (`toggleAdminRole`·`changeUserStatus` 를 `tx` 로 호출, 거부 시 `ProfileSaveRejected` 로 롤백). 마지막 관리자 판정 `admin-role.ts:92` (`LAST_ADMIN_PROTECTED`), 세션 무효화 `admin.ts:185` (tx 전달) | P-5 `:329`(모킹), P-6 `:346`, P-6b `:362` (Prisma data 에 `isAdmin`/`status` 없음) | **충족** (낮음 항목 1 참조) |
| **REQ-MEMB-007** 이용 제한: 종료일 당일까지 로그인 거부(같은 실패 응답), 네 값은 관리자 화면만 | 스키마 열 4개 `schema.prisma` 는 M1 마이그레이션(`restrictedUntil` 등) 로 존재. 로그인 게이트 `login.ts` 4.5 단계 (`isUsageRestricted` → `failClosed`, INVALID_CREDENTIALS) — diff `+` 블록. 판정 함수 `isUsageRestricted`/`todayInSiteTimezone` `login.ts` (diff 상단). 자동 로그인 `apps/web/lib/auth/config.ts` (`if (user.restrictedUntil)` → `null`). 사이트 시간대 `readSiteTimezone` `config.ts` (**출처 문제 — 중요 B**). 화면 `page.tsx`·`MemberEditForm.tsx:192-204`, 저장 `user.ts:665-672` | login.test "이용 제한 종료일" 6건(실제 `login()` 사용), authorize.test LGP-002 2건(판정 함수 **mock**), P-7 `:388`, P-7b `:419`, `page.test.tsx:96`(AC-007 표시) | **충족(의도대로) 단 중요 B·C** |

### 1.1 빠진 REQ / AC
- 빠진 REQ: 없음 (001~007 모두 코드 있음).
- 빠진 AC 검증: AC-MEMB-004 의 "**현재 비밀번호 정책** 하에서" 부분 (A).
- 그 밖에 spec §3.A 의 `REQ-MEMB-008` 이후는 M3 이후 범위라 이번 대조에서 제외.

---

## 2. 질문별 판정

### Q2. REQ-MEMB-003 원자성 — 한 트랜잭션인가, 검증 실패 시 아무것도 쓰지 않는가

- **검증 실패 시 쓰기 없음: 맞음.** 모든 검증(중복·정책·그룹·추가 항목)이 `user.ts:597-654` 에서 쓰기 전에 끝나고, 오류가 있으면 `return { ok:false, ... }` (`:652-654`). 쓰기 경로 (`:656-` 이후)에 도달하지 않는다. P-1c·P-2d·P-2e·P-2g 가 `expectNothingWritten()` 류 단언으로 확인한다.
- **저장은 한 트랜잭션: 맞음.** `ctx.prisma.$transaction(async (tx) => ...)` (`:685-735`) 안에서 ① `toggleAdminRole` ② `changeUserStatus` ③ `tx.user.update` ④ `nicknameChangeLog.create` ⑤ 그룹 `deleteMany`/`createMany` ⑥ `revokeAllSessions` 가 모두 같은 `tx` 로 실행된다.
- **롤백 조건:** ①·② 가 `{ok:false}` 를 주면 `ProfileSaveRejected` 를 던져 트랜잭션 전체가 롤백된다 (`:692-703`, `:737-738` 에서 결과로 변환). ③~⑥ 중 예외가 나도 `throw err` (`:748`) 로 롤백.
- **`tx.ts` 헬퍼:** `withTransaction(prisma, fn)` 은 `'$transaction' in prisma` 이면 새 트랜잭션을 열고, 아니면 그대로 실행한다 (`packages/auth/src/tx.ts`). `admin.ts:269`·`admin-role.ts:75` 가 이 헬퍼를 쓴다. `updateProfile` 이 넘기는 `tx` 는 interactive 트랜잭션 클라이언트이므로 중첩 `$transaction` 을 시도하지 않는다. (Prisma 내부 denylist 에 `$transaction` 이 있다고 알려져 있으나 이번에 Prisma 소스로 확인하지 않았다 — **미확인**. 테스트에서는 mock `txClient` 에 `$transaction` 이 없어 이 분기를 타지 않는다.)
- **약점 (낮음 1):** 원자성 테스트는 mock 이다. `user.update-profile.test.ts:57` 의 `mockTransaction` 은 콜백을 실행만 하고 롤백을 하지 않으며, `changeUserStatus`·`toggleAdminRole`·`revokeAllSessions` 도 `vi.mock` 으로 교체되어 있다 (`:20-30`). P-6c (`:373-385`) 는 "콜백이 reject 된다"만 단언하므로, **실제 DB 롤백은 증명되지 않았다.** 실제 PostgreSQL 에서 한 번 확인하는 통합 테스트가 필요하다 (M8 재실행 목록에 추가 권장).
- **경쟁 조건:** 검증은 `$transaction` 밖에서 한다(`:600-650`). 같은 값을 동시에 저장하면 unique 제약(`schema.prisma:321-332`)이 P2002 로 막고 `:741-747` 에서 필드별 오류로 바꾼다. 검증 단계 쓰기 0 과 충돌하지 않는다.

### Q3. 이용 제한 로그인 — 같은 실패 응답인가

- **응답 본문: 같다.** `login.ts` 4.5 단계가 `failClosed(ctx, ip, identifier, userAgent)` 를 호출한다. 이 함수는 status 게이트(`:270`), 사용자 없음(`:261`), 비밀번호 불일치(`:279`) 와 **같은 경로**이며 `{ ok:false, code:'INVALID_CREDENTIALS' }` 를 돌려준다. 사유·종료일은 응답에 없다. login.test 6건이 이를 확인한다 (사유 비공개 케이스 포함).
- **경계:** `isUsageRestricted` 는 `restrictedUntil` 의 UTC 날짜 문자열과 사이트 시간대의 "오늘" 을 문자열 비교한다 (`login.ts` 판정 함수). 종료일 당일 포함, 익일 00:00 성공 — D3 의 "종료일 당일까지 제한"과 맞다. 단 **시간대 출처가 spec 과 다르다 (중요 B).**
- **자동 로그인:** `config.ts` 자동 로그인 분기에도 `if (user.restrictedUntil)` 검사가 있어 `null` (세션 없음) 을 돌려준다. 실패 응답이 로그인 실패와 같은 형태인지는 `authorize()` 의 `null` 반환이 일반 실패와 같은 경로이므로 맞다(미확인: NextAuth 가 자동 로그인 실패를 로그인 실패와 구분하는 방식은 확인하지 않았다).
- **시간차 (중요 C):** 제한 판정(`login.ts` 4.5 단계)은 비밀번호 검증 **이전**에 돈다. 따라서 제한 회원은 argon2 검증 없이 즉시 실패하고, 틀린 비밀번호는 argon2 검증 뒤에 실패한다. 응답 본문은 같지만 **응답 시간이 다르므로 제한 상태가 노출된다.** 이는 기존 status 게이트(`login.ts:266-270`, 주석이 "비밀번호 검증조차 하지 않는다"고 명시)와 같은 패턴이다. 다만 spec 은 "같은 응답"을 요구하므로 시간차까지 같게 하려면 `!user` 분기처럼 `verifyPassword(rawInput.password, await getDummyEncoded())` 를 제한 분기에서도 먼저 돌려야 한다 (`login.ts:260` 참조).

### Q4. 새 관리자 표면의 가드, 해시·메모 노출

- **`getProfile`·`updateProfile`:** 둘 다 `protectedAdminProcedure` (`user.ts:566`, 조회는 `:272` 근방). 이 프로시저는 `requireAdmin`(IP·사이트락) + `requireAdmin2FAIfEnabled`(`enforceAdmin2FA`) + `auditLogger` 를 거친다 (`trpc.ts:130-133`, 이미 M8 보고에 기록).
- **`members/[id]/page.tsx`:** Server Component. 가드는 `admin/layout.tsx:38-41` 의 `isAdminSession` + redirect 에 의존한다 (같은 패턴의 기존 `admin/site/points/page.tsx` 와 동일).
- **`members/[id]/actions.ts`:** `'use server'` 함수에 인라인 가드가 없고 `getServerCaller()` → tRPC 프로시저로 간다. 기존 회원 액션(`members/settings`, `terms`, `groups`)과 같은 방식이라 일관성은 있다. 게시판 인라인 액션의 `assertAdminServerAction` (D-7) 패턴과는 다르다 — **낮음 3 (정책 결정 확인 권장)**.
- **해시 노출:** `getProfile` 의 `select` 에 `passwordHash` 가 없다 (`user.ts:272-` 근방). `updateProfile` 은 `{ok, id}` 또는 `{ok:false, code, errors}` 만 반환하고 `errors` 는 고정 문구다 (`:652`, `:738`). 새 비밀번호는 `auditLogger` 가 키 이름(`newPassword`, `SENSITIVE_KEY_PATTERN = /password|secret|token|key/i`, `trpc.ts:75`)으로 마스킹한다. 폼 오류는 `actions.ts:86-96` 에서 zod 메시지를 일반 문구로 바꾼다.
- **메모 노출:** `adminMemo`·`restrictionReason`·`denyReason` 은 `getProfile` 과 `page.tsx` 에만 나온다. 모두 관리자 페이지이므로 REQ-MEMB-007 의 "관리자 화면에만" 에 맞다. 단 `auditLogger` 가 입력 전체를 `AdminLog` 에 쓰므로 이 세 값도 AdminLog 에 평문으로 남는다 (관리자 감사 로그 — 기능상 문제는 아니나 M8 에서 확인 대상으로 기록).
- **기존 `admin.user.get` (낮음 4, 신규 아님):** `user.ts:260-263` 은 `findUnique` 전체 행을 돌려주므로 `passwordHash` 가 포함된다. 새 페이지는 쓰지 않지만 같은 관리자 tRPC 클라이언트에서 호출 가능하다. 코드 주석(`getProfile` 위)이 이를 인정하고 있다. 이번 M2 범위는 아니지만 M8 보안 점검 때 제거 또는 필드 제한을 권장한다.

### Q5. 테스트가 대상 코드를 실제로 import 하는가

| 테스트 | 대상 import | mock 범위 | 판정 |
|---|---|---|---|
| `user.update-profile.test.ts` | `await import('./user')` + `createCallerFactory(adminUserRouter)` (`:119-123`) — **실제 라우터** | `@rhymix-ts/auth` 중 `changeUserStatus`·`toggleAdminRole`·`revokeAllSessions` 를 교체 (`:20-30`). `validateNickname`·`hashPassword` 는 실제 (`:23-24`) | 대상 호출 확인. 단 세 부품이 mock 이라 **원자성·세션 무효화·마지막 관리자 규칙은 이 파일로는 실제 검증되지 않는다** (낮음 1) |
| `members/[id]/actions.test.ts` | `await import('./actions')` (`:47` 등) — 실제 액션 | `@/lib/trpc/server` 의 `getServerCaller` 와 `next/cache` (`:12-15`) | 경계에서만 mock. 타당 |
| `members/[id]/page.test.tsx` | 페이지 import (동적) — 실제 페이지 렌더 | `@/lib/trpc/server`, `next/cache`, `next/navigation` (`:41-50`) | 타당 |
| `packages/auth/src/login.test.ts` | `import { type LoginConfig, login } from './login'` (`:20`) — **실제 `login`** | DB 등 경계 | 타당. 이용 제한 6건이 실제 판정 함수를 탄다 |
| `apps/web/lib/auth/authorize.test.ts` | `import credentialsProvider` 류 — 실제 `config.ts` | `@rhymix-ts/auth` 의 `isUsageRestricted` 를 `isUsageRestrictedMock` 으로 교체 (`:45`) | **낮음 2:** 자동 로그인 제한 2건은 판정 함수가 mock 이라 "true 면 null" 연결만 증명한다. 경계 계산은 login.test 가 맡는다 |
| `authorize-max-error.test.ts` | 실제 `./config` (`:50`) | `@rhymix-ts/auth` 전체 mock, `isUsageRestricted: vi.fn()` (`:20-24`) | 이 파일의 목적(maxErrorCount 전달)에는 타당. 제한 판정은 이 파일과 무관 |

- 타입 전용 import 나 사본을 테스트 대상으로 쓴 파일은 없다. `import type` 은 `PrismaClient` 등 타입에만 쓰였다.

---

## 3. 결함 목록 (심각도 순)

### 중요 (important)

**A. REQ-MEMB-004 — 관리자 비밀번호 재설정에 비밀번호 정책이 적용되지 않는다.**
- 근거: `user.ts:674-678` 은 `input.newPassword` 를 `hashPassword` 로 바로 해시한다. 입력 스키마 `user.ts` `UpdateProfileInputSchema` 의 `newPassword` 는 `min(8).max(100)` 뿐이다.
- 비교: 가입 `signup.ts:302` 은 `validatePasswordPolicy(input.password, ctx.config.passwordPolicy)` 와 `COMMON_PASSWORDS` 검사 (`signup.ts:296-299`). 재설정 `password-reset.ts:157` 도 `validatePasswordPolicy` 를 호출한다.
- 실패 시나리오: 관리자가 `12345678` 같은 약한 비밀번호를 정책 설정(`passwordPolicyLevel` 높음)과 무관하게 저장한다. spec REQ-MEMB-004 의 "under the current password policy" 를 위반한다.
- 권장: 해시 전에 `validatePasswordPolicy` 와 `COMMON_PASSWORDS` 를 적용하고 실패 시 `errors.newPassword` 로 전체 거부한다 (REQ-MEMB-003 과 맞춤). 정책 값은 가입과 같은 출처(`ctx.config.passwordPolicy`)를 써야 하는데, 관리자가 저장하는 `passwordPolicyLevel` 이 어느 설정 키인지 이번에 확인하지 않았다 (미확인).
- 테스트 추가: P-3 에 약한 비밀번호 거부 케이스, AC-MEMB-004 와 대응.

**B. REQ-MEMB-007 — 사이트 시간대 출처가 spec 과 다르다.**
- spec: "사이트 시간대는 `Site.timeZone`(`schema.prisma:31`)" (`spec.md` §3.A 의 REQ-MEMB-007 설명 및 `design.md` D3: "사이트 시간대의 오늘").
- 구현: `apps/web/lib/auth/config.ts` `readSiteTimezone` 이 `SiteSetting` `advanced.routing` 의 `siteTimezone` 을 읽는다. 값이 없으면 `Asia/Seoul` 로 돌아간다 (`login.ts` `DEFAULT_SITE_TIMEZONE`).
- 두 저장소가 따로 있다. `Site.timeZone` 은 설치 시 쓰이고(`install/actions.ts:208,260`) 관리자 사이트 설정 화면에 표시된다(`admin/settings/site/page.tsx:36`). 고급 설정 저장은 `advanced.routing` 에 쓴다(`admin/settings/advanced/actions.ts:30`). 둘이 다르면 **관리자가 화면에서 보는 시간대와 제한 경계가 어긋난다.**
- 실패 시나리오: 설치 시 `Site.timeZone = 'America/New_York'`, `advanced.routing` 미설정 → 제한 경계를 `Asia/Seoul` 로 계산한다.
- 권장: spec 을 따라 `Site.timeZone` 을 정본으로 하거나, spec 을 고쳐 `advanced.routing` 을 정본으로 정한다. 어느 쪽이든 한 곳으로 모은다. 사용자 결정 사항일 수 있으므로 메인 세션에서 확인 권장.

**C. REQ-MEMB-007 — 제한 회원 로그인의 응답 시간차로 제한 상태가 노출된다.**
- 근거: `login.ts` 4.5 단계(제한 판정)가 `verifyPassword`(5단계) 보다 앞선다. 제한 회원은 argon2 검증 없이 즉시 `failClosed` 된다.
- 비교: 사용자 없음 분기는 `verifyPassword(rawInput.password, await getDummyEncoded())` 로 시간을 맞춘다 (`login.ts:259-261`). 제한 분기는 이것을 하지 않는다.
- 실패 시나리오: 공격자가 같은 계정에 틀린 비밀번호를 넣어 응답 시간을 재면 제한 계정(빠름)과 일반 계정(느림)을 구분할 수 있다. 응답 본문이 같아도 spec 의 "같은 응답"을 시간 측면에서는 깨뜨린다.
- 참고: 기존 status 게이트(`login.ts:266-270`)도 같은 패턴이다. 이번 M2 에서 새로 생긴 것이 아니라 확장된 것이다. 그래도 REQ-007 은 이 분기를 새로 추가하므로 같은 처리를 권장한다.
- 권장: 제한 분기 앞에서도 `verifyPassword(rawInput.password, await getDummyEncoded())` 를 호출한 뒤 `failClosed` 한다. 테스트는 "제한 회원과 틀린 비밀번호가 verifyPassword 를 같은 횟수 호출한다"로 단언할 수 있다.

### 낮음 (nit / 테스트·정책)

**낮음 1. 원자성·롤백 테스트가 mock 기반이다** — `user.update-profile.test.ts:20-30` (부품 mock), `:57` (`mockTransaction` 은 롤백 없음), `P-6c` (`:373-385`, 콜백 reject 만 단언). 실제 PostgreSQL 에서 "관리자 변경 후 상태 변경 거부 → 관리자 변경도 취소"를 확인하는 통합 테스트를 M8 재실행 목록에 추가할 것. 같은 문제로 "마지막 관리자 보호"(P-5, `:329`)도 mock 결과(`LAST_ADMIN_PROTECTED`)만 확인하며, 실제 규칙은 `admin-role.test.ts` (기존) 가 맡는다.

**낮음 2. 자동 로그인 제한 테스트가 판정 함수를 mock 한다** — `authorize.test.ts:266` (`isUsageRestrictedMock.mockReturnValue(true)`). "true 면 null" 연결은 증명하지만 경계 계산은 증명하지 않는다. 경계는 `login.test` 6건이 맡는다. 자동 로그인 분기에서 실제 함수를 쓰는 케이스 1건을 추가하면 충분하다.

**낮음 3. 회원 상세 Server Action 에 인라인 가드가 없다** — `members/[id]/actions.ts` (기존 `members/settings/actions.ts` 등과 같은 방식). tRPC 미들웨어가 가드하므로 보안상 결함은 아니다. 다만 게시판 인라인 액션의 D-7 패턴(`assertAdminServerAction` 직접 호출)과 달라서, 정책으로 통일할지 결정이 필요하다.

**낮음 4. 기존 `admin.user.get` 이 `passwordHash` 를 포함한 전체 행을 반환한다** — `user.ts:260-263`. 이번 M2 신규 코드는 아니고 새 화면도 쓰지 않는다. 그러나 같은 관리자 클라이언트에서 호출할 수 있으므로 M8 보안 점검 때 필드를 제한하거나 제거할 것을 권장한다.

---

## 4. 확인하지 못한 것 (미확인)

1. Prisma 인터랙티브 트랜잭션 클라이언트가 `$transaction` 을 노출하는지 (`tx.ts` 분기에 영향). 소스로 확인하지 않았다.
2. `validatePasswordPolicy` 에 넘길 정책 값의 정본 키 (관리자 `passwordPolicyLevel` 이 어느 `SiteSetting` 키인지). 결함 A 권장안의 전제다.
3. 자동 로그인 실패 응답이 NextAuth 에서 일반 로그인 실패와 구분되는지.
4. 실제 DB 롤백 동작 (낮음 1). 테스트 실행 금지 조건으로 확인하지 못했다.
5. `updateProfile` 의 `auditLogger` 가 남기는 `target` 이 빈 문자열인 점 (D6 가 M8 몫으로 정함). M2 결함이 아니므로 제외.
