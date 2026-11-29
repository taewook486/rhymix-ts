# lgp-002-m5m7-prep — SPEC-LEGACY-PARITY-002 M5·M6·M7 사전 조사 (읽기 전용)

- 요청: card `002-M5M7-prep` (moai → moai3)
- 기준: HEAD `b1ca8a0` (`git rev-parse --short HEAD` 실측). 작업 트리 값은 쓰지 않았고 `git show HEAD:` / `git grep HEAD` 만 사용. `apps/web/lib/auth/config.ts` 도 HEAD 기준으로 읽었다.
- 수행: 파일 수정·git 쓰기·테스트·빌드·서버 실행 없음.

---

## 1. M5 — 사이트 포인트 설정 + 게시판 포인트 화면

### 1-1. 현재 구조 (HEAD)

| 파일 | 역할 | 근거 |
|---|---|---|
| `apps/web/app/admin/site/points/page.tsx` | Server Component. `getSitePointConfig(prisma)` 로 조회 후 `PointConfigForm` 에 `initialConfig` 전달 | `page.tsx:14`(조회), `:20`(props). 가드 호출 없음 — 상위 `apps/web/app/admin/layout.tsx:38-41` 의 `isAdminSession` 검사 + redirect 에 의존 |
| `apps/web/app/admin/site/points/PointConfigForm.tsx` | Client Component. 로컬 state 로 전체 config 보관, submit 시 `fetch('/admin/api/site/points/config', { method: 'POST', body: JSON.stringify(config) })` | `PointConfigForm.tsx:26-30`(fetch·body 가 **state 전체**) |
| `apps/web/app/admin/api/site/points/config/route.ts` | POST 라우트. `adminServerActionCheck()` 로 가드 → 실패 시 403 | `route.ts:13-17`. 본문 `req.json()` 을 그대로 `setSitePointConfig(prisma, body)` 에 전달 (`:20-21`). zod 파싱은 라우트에 없음 |
| `packages/point/src/config.ts` | `getSitePointConfig`(`:5-27`) / `setSitePointConfig`(`:29-40`) | `setSitePointConfig` 는 현재값과 `{...current, ...config}` 를 `PointSiteConfigSchema.parse` 한 뒤 upsert (`config.ts:33-39`) |

### 1-2. 폼의 입력 필드와 저장 키

| 폼 입력 | 위치 | 저장 키 (DB 컬럼) | 비고 |
|---|---|---|---|
| 회원가입 보너스 (number, min 0) | `PointConfigForm.tsx:56-61` | `signupBonus` | `parseInt || 0` |
| clampToZero (checkbox) | `:73-77` | `clampToZero` | |
| allowNegativeBalance (checkbox) | `:88-92` | `allowNegativeBalance` | |
| 기본 레벨 (number, min 1) | `:106-109` | `defaultLevel` | `parseInt || 1`. 도움말 문구가 "Phase 3 stub" (`:114`) |

### 1-3. M1 로 늘어난 `SitePointConfig` 13열 — 폼·라우트 처리 여부

M1 마이그레이션 `20261129000000_spec_legacy_parity_002_m1_data_model/migration.sql:4-17` 의 `ADD COLUMN` 13개 (스키마 `schema.prisma:692-709`).

| 열 | 스키마 위치 | 폼 입력 | 라우트·서비스 |
|---|---|---|---|
| signupBonus | 687 | 있음 | 스키마 파싱 |
| clampToZero | 688 | 있음 | 스키마 파싱 |
| allowNegativeBalance | 689 | 있음 | 스키마 파싱 |
| defaultLevel | 690 | 있음 | 스키마 파싱 |
| pointName | 692 | **없음** | 스키마 파싱 (`PointSiteConfigSchema` `schemas.ts:59`) |
| maxLevel | 693 | **없음** | 스키마 파싱 (`schemas.ts:60`) |
| levelSteps | 695 | **없음** | 스키마 파싱 (`schemas.ts:62`) |
| levelIconSet | 696 | **없음** | 스키마 파싱 (`schemas.ts:63`) |
| actionAmounts | 698 | **없음** | 스키마 파싱 (`schemas.ts:65`, 키 16종 zero-fill) |
| actionDayLimits | 699 | **없음** | 스키마 파싱 (`schemas.ts:66`, 키 11종) |
| readExceptNotice | 701 | **없음** | 스키마 파싱 |
| readAuthorExceptNotice | 702 | **없음** | 스키마 파싱 |
| revertDocumentOnDelete | 704 | **없음** | 스키마 파싱 |
| revertCommentOnDelete | 705 | **없음** | 스키마 파싱 |
| revertUploadOnDelete | 706 | **없음** | 스키마 파싱 |
| disableDownload | 708 | **없음** | 스키마 파싱 |
| disableReadDocument | 709 | **없음** | 스키마 파싱 |

- 요약: 폼이 다루는 것은 **4열**(signupBonus, clampToZero, allowNegativeBalance, defaultLevel). 나머지 **13열(= M1 신규 전부)** 은 UI 가 없다.
- 라우트는 스키마 기반으로 임의 필드를 받아들이므로 API 수준에서는 저장 가능하다.
- **값 보존 판정(코드 근거):** 폼은 `initialConfig` (`getSitePointConfig` 의 17필드 전체) 를 state 로 들고 있다가 전체를 POST 한다 (`PointConfigForm.tsx:18, :29`). `setSitePointConfig` 는 `{...current, ...config}` 병합이다 (`config.ts:34`). 따라서 M1 신규 13열은 저장 시 **기본값으로 덮이지 않고 현재값이 그대로 돌아간다.** 단 런타임 실측은 하지 않았다(미확인).
- 주의: `actionAmounts` 등 JSON 열은 폼 state 에서 그대로 직렬화되므로 키 누락 시 zero-fill 된다 (`schemas.ts:42-51`). 이 경로의 손실 여부는 미확인.

### 1-4. 게시판 하위 화면 구조 (feed·permissions) — 게시판별 포인트 화면 참고용

두 페이지 모두 **같은 형태**다.

| 항목 | `boards/[mid]/feed/page.tsx` | `boards/[mid]/permissions/page.tsx` |
|---|---|---|
| 형태 | 서버 컴포넌트 (`export default async function`) + **인라인 Server Action** (`'use server'` 함수가 페이지 본문 안) | 동일 |
| 사이트 식별 | `headers()` → `x-site-id` → 실패 시 `notFound()` (`feed:27-30`) | 동일 (`perms:32-35`) |
| 로그인·관리자 확인 | `auth()` 후 `!session?.user?.isAdmin` 이면 `redirect('/login?callbackUrl=...')` (`feed:32-35`) | 동일 (`perms:37-40`) |
| 모듈 인스턴스 | `getModuleInstanceByMid(siteId, mid, { prisma })`, 없으면 `notFound()` (`feed:37-38`) | 동일 (`perms:42-43`) |
| board 조회 | `prisma.board.findUnique({ where: { moduleInstanceId } })` (`feed:40-42`) | 동일 (`perms:45-47`) |
| 인라인 액션 가드 | `await assertAdminServerAction()` (`feed:57`) — D-7 주석: 인라인 액션은 직접 호출될 수 있어 본문에서 IP·2FA 포함 가드를 다시 통과 | `await assertAdminServerAction()` (`perms:78`) |
| 쓰기 | `tx.board.update({ data: { feedConfig } })` (`feed:69-73`) | `prisma.board.update({ data: { permissions } })` (`perms:93-96`) |
| 후처리 | `revalidateTag(...)` (`feed:80`) → `redirect` (`feed:82`) | `redirect` (`perms:98`) |
| 입력 검증 | `boardFeedConfigSchema.parse` (`feed:59-67`) | 체크박스 → 배열 직접 조립 (`perms:80-91`) |

- 게시판별 포인트 화면은 같은 형태(서버 페이지 + 인라인 액션 + `assertAdminServerAction` + `board.update`)로 만들면 기존 패턴과 일치한다. 쓰는 필드는 `pointPerDocument/Comment/VoteUp/VoteDown/Download/FileUpload`(`schema.prisma:813-818`) 와 `pointOverrides`(`:821`, `Json`).
- 미확인: `pointOverrides` 의 JSON 형태(키·값 구조)는 스키마에 주석이 없고 코드에서 쓰지 않으므로 설계가 필요하다.

---

## 2. M6·M7 — 회원 설정 로그인 탭 · 기능 탭

### 2-1. 로그인 탭 (`LoginSettingsForm`)

- 폼 필드 (`apps/web/app/admin/members/settings/forms.tsx`, `LoginSettingsForm` 는 `:337` 부터): `allowAutoLogin`(`:364`), `autoLoginDuration`(`:379`), `maxFailedAttempts`(`:394`), `redirectAfterLogin`(`:408`). **4개.**
- 저장 경로: 폼 `action={formAction}` → `updateLoginSettingsAction` (`actions.ts:127-152`) → `caller.admin.settings.updateLogin(parsed.data)` (`actions.ts:143`) → tRPC `updateLogin` (`routers/admin/settings.ts:501-548`).
- 액션 입력 스키마 `UpdateLoginSettingsSchema` (`actions.ts:120-125`): 4개만 존재.
- 라우터 입력 스키마 `LoginSettingsSchema` (`settings.ts:86-95`): 6개. 추가 2개:
  - `failedAttemptWindowMinutes` — `.default(10)` (`settings.ts:92`)
  - `invalidateOtherSessions` — `.default(false)` (`settings.ts:94`)
- `updateLogin` 는 6개 전부 `setSiteSetting` 으로 저장한다 (`settings.ts:533-543` 에 두 M1 키 포함).

**덮어쓰기 판정 — 덮어씀 (코드 근거):** 액션이 두 키를 보내지 않으므로 tRPC 입력 파싱에서 zod `.default` 가 적용되어 `failedAttemptWindowMinutes = 10`, `invalidateOtherSessions = false` 가 **매 저장마다** 기록된다. 관리자가 이전에 다른 값을 저장했어도 기본값으로 되돌아간다.

**추가 발견 — 저장해도 런타임에 영향 없음:**
- `apps/web/lib/auth/config.ts:137` 은 `member.login.maxFailedAttempts` 만 읽는다.
- `config.ts:151-166` 의 `login()` 호출 config 는 `passwordPolicy`, `captchaEnabled`, `captchaSecretKey`, `captchaThreshold`, `autoRehashEnabled`, `maxErrorCount` 6개다. **`windowMinutes` 는 전달하지 않는다** (`config.ts:142` 주석: "windowMinutes 는 저장 화면이 없어 건드리지 않는다").
- `packages/auth/src/login.ts:160` 은 `windowMinutes ?? 10` 을 쓴다. 따라서 `failedAttemptWindowMinutes` 를 저장해도 `login()` 에 도달하지 않는다.
- `invalidateOtherSessions` 는 HEAD 어디에서도 읽지 않는다 (`git grep` 결과: `settings.ts` 만). 로그인 성공 시 세션 무효화 로직은 없다.

### 2-2. 기능 탭 (`FeatureSettingsForm`)

- 폼 필드 (`forms.tsx:599` 부터): `allowProfileImage`(`:626`), `allowSignature`(`:638`), `exposeInMemberSearch`(`:650`), `allowMessages`(`:662`). **4개.**
- 저장 경로: `updateFeatureSettingsAction` (`actions.ts:242-267`, 4필드 파싱 `:246-251`) → `caller.admin.settings.updateFeature` (`actions.ts:258`) → `routers/admin/settings.ts:694-740`.
- 라우터 스키마 `FeatureSettingsSchema` (`settings.ts:106-121`): 11개. `member.feature.*` 7종 (`scrappedDocuments`, `savedDocuments`, `myDocuments`, `myComments`, `activeLogins`, `authLog`, `nicknameLog`)은 모두 `.default(true)` (`settings.ts:114-120`).
- `updateFeature` 는 11개 전부 저장한다 (`settings.ts:726-736` 의 `for` 루프 포함).

**덮어쓰기 판정 — 덮어씀 (코드 근거):** 폼과 액션이 7종을 보내지 않으므로 zod 기본값 `true` 가 적용되어 **기능 탭을 저장할 때마다 방문자 회원 메뉴 7종이 전부 `true` 로 덮인다.** 관리자가 한 번 꺼 둔 메뉴가 다음 저장에서 다시 켜진다.

**소비처:** M1 신규 7종을 읽는 코드는 HEAD 에 없다 (`settings.ts:112-113` 주석이 SPEC-LEGACY-PARITY-008 에서 구현 예정이라고 명시). `member.feature.allowMessages` 만 `content/message.ts:43,80` 에서 읽힌다.

### 2-3. `apps/web/lib/auth/config.ts` 가 `login()` 에 넘기는 인자 (HEAD)

| 인자 | 값 | 위치 |
|---|---|---|
| 1번째 (입력) | `{ identifier, password, ip, userAgent, captchaToken }` | `config.ts:151-152` |
| 2번째 `prisma` | `prisma` | `config.ts:154` |
| `config.passwordPolicy` | `'normal'` (고정) | `config.ts:156` |
| `config.captchaEnabled` | 저장값 기반 boolean | `config.ts:158` |
| `config.captchaSecretKey` | `captchaSecretKey?.value` | `config.ts:159` |
| `config.captchaThreshold` | `captchaThreshold?.value ?? 5` | `config.ts:160` |
| `config.autoRehashEnabled` | `autoRehashSetting?.value ?? true` | `config.ts:162` |
| `config.maxErrorCount` | 저장된 `member.login.maxFailedAttempts` (양의 정수일 때만), 아니면 `undefined` | `config.ts:143-147`, `:164` |
| `config.windowMinutes` | **미전달** | — |

- DB 에서 읽는 키 목록 (`config.ts:121-139`): `security.captcha.login.enabled`, `security.captcha.turnstile.secretKey`, `security.login.captchaThreshold`, `security.password.autoRehashEnabled`, `member.login.maxFailedAttempts`. M1 의 `failedAttemptWindowMinutes`·`invalidateOtherSessions` 는 없다.

### 2-4. M6·M7 판정 요약

| 항목 | 상태 | 근거 |
|---|---|---|
| 로그인 탭 저장이 `failedAttemptWindowMinutes`·`invalidateOtherSessions` 를 기본값으로 덮어씀 | **확인 (코드)** | 액션 스키마에 없음(`actions.ts:120-125`) + 라우터 `.default`(`settings.ts:92,94`) |
| 기능 탭 저장이 `member.feature.*` 7종을 `true` 로 덮어씀 | **확인 (코드)** | 액션 스키마에 없음(`actions.ts:246-251`) + 라우터 `.default(true)`(`settings.ts:114-120`) |
| 두 M1 로그인 키가 런타임에 적용되는지 | **적용 안 됨** | `config.ts:151-166` 미전달, `login.ts:160` 기본값 10 사용; `invalidateOtherSessions` 소비처 없음 |
| 기능 7종 토글이 메뉴 노출에 쓰이는지 | **아직 미구현** | `settings.ts:112-113` 주석 — SPEC-008 에서 구현 예정 |

---

## 미확인 (Gaps)

1. 폼 저장 실제 실행 결과 (DB 행 변화) — 서버·테스트 실행 금지 조건으로 미실행. 위 덮어쓰기 판정은 **zod 기본값 적용 규칙에 근거한 코드 판정**이며 런타임 검증은 아니다. M6 착수 시 실측 필요.
2. `members/settings/actions.ts` 의 Server Action 들은 `assertAdminServerAction()` 을 호출하지 않는다 (`actions.ts` 전체 확인). 가드는 tRPC `protectedAdminProcedure` 에 의존하는 것으로 보이나, 그 미들웨어가 IP·2FA 를 포함하는지는 이번에 확인하지 않았다. 게시판 인라인 액션의 D-7 패턴과 차이가 있으므로 M6 전에 확인 권장.
3. 포인트 폼 저장 시 M1 13열이 실제로 보존되는지 — 병합 로직으로 보아 보존되지만 DB 실측은 미실행.
4. `pointOverrides` JSON 구조 — 스키마·코드에 명세 없음.
5. `packages/point/src/schemas.ts` 의 `POINT_ACTION_KEYS`(16종)·`POINT_DAY_LIMIT_KEYS`(11종) 목록 원문은 이번에 전부 읽지 않았다(개수는 스키마 주석 기준).
6. `apps/web/app/admin/site/points/page.tsx` 의 가드는 상위 `layout.tsx:38-41` 에 의존하는 것으로 판단했으며, layout 이 모든 하위 경로를 덮는지는 세부 라우팅 설정 미확인.
