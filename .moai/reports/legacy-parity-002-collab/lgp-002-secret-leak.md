# lgp-002-secret-leak — User 민감 열 응답 노출 전수 조사 (읽기 전용)

- 요청: card `002-M8-secret-leak` (moai → moai3)
- 기준: HEAD `b1ca8a0` (`git show HEAD:` / `git grep HEAD` 만 사용). 작업 트리 변경은 보지 않았다.
- 대상 열 (`packages/db/prisma/schema.prisma` `model User`):
  - `passwordHash` (`:324`)
  - `twoFactorSecret` (`:382`, AES-GCM 암호문)
  - `twoFactorBackupCodes` (`:385`, SHA-256 해시 배열)
  - `adminMemo` (`:355`, M1 신규), `denyReason` (`:354`, M1), `restrictionReason` (`:353`, M1)
  - 참고: `sessionsRevokedAt` (`:350`)
- 수정·git 쓰기·테스트·서버 실행 없음.

---

## 0. 요약

| 심각도 | 건수 | 내용 |
|---|---|---|
| 높음 | 0 | 현재 화면·클라이언트로 실제 전달되는 경로에서 민감 열이 나가는 것은 확인되지 않았다 |
| 중간 (잠재) | 1 | `admin.user.get` (`routers/admin/user.ts:161-165`): `findUnique` 전체 행을 그대로 반환. 호출처 0이지만 tRPC 로 노출되어 있다 |
| 설계상 의도 (확인) | 2 | 2FA 등록 시 base32 `secret` 과 백업 코드 평문을 **등록 중 관리자에게 한 번** 반환 (`two-factor.ts:200-204`, `:260-262`). REQ-2OTP-020·025 |

결론: 민감 열이 응답에 섞이는 경로는 `admin.user.get` 한 곳이다. 나머지는 모두 `select` 로 제한되어 있거나 응답 전에 후처리로 걸러진다. 단, 이 조사는 **"User 행을 통째로 돌려주는 곳"** 기준이다. include 로 관계를 넓히는 곳도 확인했다 (아래 §1-2).

---

## 1. 응답에 User 행이 섞일 수 있는 곳 (전수)

### 1-1. 잠재 노출 (통째 반환)

| 위치 (HEAD) | 호출 형태 | 응답에 섞이는 민감 열 | 클라이언트 도달 | 판정 |
|---|---|---|---|---|
| `apps/web/server/api/routers/admin/user.ts:161-165` `get` | `ctx.prisma.user.findUnique({ where: { id } })` — **select 없음** | `passwordHash`, `twoFactorSecret`, `twoFactorBackupCodes`, `adminMemo`, `denyReason`, `restrictionReason`, `sessionsRevokedAt` 등 전부 | tRPC `protectedAdminProcedure` 로 노출. **앱 내 호출처 0** (`git grep "user\.get"` 결과 없음). 호출하면 브라우저까지 간다 | **중간 (잠재)** |

- 가드: `protectedAdminProcedure` (requireAdmin + 2FA + auditLogger). 관리자 세션이 있어야 한다.
- 위험 시나리오: 관리자 권한을 가진 클라이언트(또는 관리자 페이지의 XSS)가 `admin.user.get` 을 호출하면 모든 회원의 argon2 해시를 받는다. 오프라인 대입이 가능하다.
- 권장: 프로시저를 제거하거나, `getProfile` 과 같은 `select` 로 바꾼다. 호출처가 없으므로 제거가 가장 단순하다. 제거 전 외부 클라이언트(e2e, 스크립트)가 쓰는지 확인 필요 — 이번 조사에서는 `apps/web` 과 `packages` 만 확인했다.

### 1-2. include 로 관계를 넓히는 곳 (User 열 노출 여부)

| 위치 | 호출 형태 | 결과 | 판정 |
|---|---|---|---|
| `admin/dashboard.ts:88-93`, `:149-154` | `author: { select: { id, nickName } }` | 제한됨 | **안전** |
| `packages/document/src/document.ts:965-971` | `author: { select: { id, userId, nickName } }` | 제한됨 (`userId` 는 로그인 ID 이지만 비밀 아님) | **안전** |
| `admin/user.ts:411-413` `nicknameLog.list` | `user: { select: { id, userId, nickName } }` | 제한됨 | **안전** |
| `lib/auth/callbacks.ts:108-116` `buildDefaultFetchUserForClaims` | `findUnique({ where, include: { groups: ... } })` — 최상위에 `select` 없음 | 전체 행을 읽지만 반환값은 `{ isAdmin, groups }` 로 타입이 좁혀져 있고, JWT 콜백은 `userData.isAdmin`·`groups` 만 쓴다 (`callbacks.ts:159-160`) | **안전 (서버 내부)** — 행 전체가 메모리에만 머문다. 응답 미노출 |

### 1-3. 기타 User 행 조회 — 전부 `select` 로 제한 (안전)

| 위치 | 용도 | select | 판정 |
|---|---|---|---|
| `admin/user.ts:136-150` `list` | 회원 목록 | `id, userId, nickName, emailAddress, status, isAdmin, lastLoginAt, createdAt` | **안전** |
| `admin/user.ts:164` → 프로시저 `getProfile` (M2 신규, 작업 트리 `user.ts:272-`) | 회원 상세 | 명시 select, `passwordHash` 없음 | **안전** |
| `admin/user.ts:329-332` `updateNickname` 사전 조회 | 닉네임 변경 | `id, nickName` | **안전** |
| `admin/user.ts:353-357` `updateNickname` 쓰기 결과 | 응답 | `select: { id, nickName }` | **안전** |
| `admin/user.ts:220-228` `create` 응답 | 회원 등록 | 명시 객체 `{ id, userId, emailAddress, nickName, status }` (`user` 필드 아래) | **안전** (명시 객체, 전체 행 아님) |
| `admin/user.ts:245` `update` 응답 | 상태 변경 | `changeUserStatus` 결과 `{ ok, targetUserId, previousStatus, newStatus }` (`packages/auth/src/admin.ts:204-209`) | **안전** |
| `admin/user.ts` `bulk` | 일괄 처리 | `softDeleteUser`/`changeUserStatus` 결과 → `{ processed }` 만 반환 (`:293`) | **안전** |
| `admin/dashboard.ts:178-181`, `:212-215` | 위젯 설정 | `dashboardWidgetPrefs` 만 | **안전** |
| `admin/two-factor.ts:285-292` | 2FA 검증 내부 | `twoFactorSecret`, `twoFactorEnabled`, `twoFactorBackupCodes` — **반환하지 않고** 검증에만 사용 (`:292` 이후 TOTP·백업 코드 비교) | **안전** (내부 사용). 단 `twoFactorSecret` 을 읽는 것 자체는 필요 |
| `packages/admin/src/security/two-factor-gate.ts:112-118` | 2FA 게이트 | `twoFactorEnabled`, `twoFactorSecret` 만 | **안전** |
| `admin/export.ts:26-28` | 내보내기 메타 | `nickName` 만 | **안전** |
| `admin/members/[id]/points/page.tsx:23-26` | 포인트 이력 화면 | `id, nickName, pointBalance` | **안전** |
| `(member)/settings/messages/page.tsx:51-54` | 쪽지 설정 | `allowMessages` | **안전** |
| `content/comment.ts:131-134`, `content/message.ts:64-67` | 알림 문구 | `nickName` (또는 `id`) | **안전** |
| `packages/point/src/service.ts:38-41`, `:90-93`, `:132-135` | 포인트 계산 | `id, pointBalance` / `pointBalance` | **안전** |
| `packages/message/src/service.ts:59-62` | 쪽지 수신 검사 | `id, denied, allowMessages` | **안전** |
| `packages/notification/src/service.ts:139-142`, `:278-281`, `hooks.ts:152-155` | 알림 대상 확인 | `id` (또는 `id`) | **안전** |
| `packages/file/src/admin.ts:477-480` | 업로더 표시 | `id, nickName` | **안전** |
| `packages/document/src/document.ts:283-286` | 작성자 스냅샷 | `userId, nickName` | **안전** |
| `lib/auth/actions.ts:351-354` | 가입 후 메일 | `emailAddress, nickName` | **안전** (서버 내부) |
| `lib/auth/config.ts:93-101` 자동 로그인 | 세션 발급 | 전체 행을 읽지만 반환은 `{ id, name, email }` (`:97-101`) | **안전** (반환 좁힘) |
| `lib/auth/callbacks.ts:346-349` 이메일 연결 | 소셜 로그인 자동 연결 | `select` 없음 — 반환된 행은 내부 연결 판단에만 쓰인다 (호출 맥락 기준. 외부 응답 경로 없음) | **안전 (내부)** |
| `app/api/admin/export/route.ts:30-32`, `import/route.ts:117-119`, `logs/export/route.ts:24-26` | 관리자 권한 확인 | `select` 없이 `findUnique`, 그러나 `user?.isAdmin` 만 쓰고 응답에 싣지 않음 | **안전** (응답 미노출). 단 불필요하게 전체 행을 읽는다 — 최적화 대상 아님 |

### 1-4. 세션·클라이언트 직렬화 경로

| 위치 | 클라이언트로 나가는 것 | 판정 |
|---|---|---|
| `lib/auth/callbacks.ts:238-249` `session` 콜백 | `session.user` 에 `id`, `isAdmin`, `groups`, `twoFactorVerified` 만 복사 | **안전**. Auth.js 세션(`/api/auth/session`)은 이 필드만 나간다 |
| `lib/auth/callbacks.ts:159-166` `jwt` 콜백 | `token.isAdmin`, `token.groups` (ID·관리자 여부만) | **안전** |
| `lib/auth/config.ts:97-101` authorize 반환 | `id`, `name`(=nickName), `email` | **안전** |
| `packages/admin/src/export/serializer.ts:7` | 주석: "passwordHash, twoFactorSecret, sessionToken, smtpPassword, clientSecret 포함 안 함" | **안전** (주석 명시. 사용자 행을 직렬화하는 코드는 이 파일에서 찾지 못했다) |

---

## 2. 2FA 응답의 의도된 노출 (확인만)

- `admin/two-factor.ts:200-204` — enroll 응답 `{ secret, otpauthUrl, qrCodeDataUrl }`. `secret` 은 base32 평문 시드다. 등록 화면에서 **등록 중인 관리자 본인에게** 한 번 보여 주는 설계다 (주석 `:201` "base32 수동 입력 폴백 (REQ-2OTP-020)"). 저장되는 값은 암호문(`twoFactorSecret`) 이다.
- `admin/two-factor.ts:260-262` — 백업 코드 평문 `backupCodes` 를 enroll 시 한 번만 반환 (주석 `:259` "REQ-2OTP-025: … 이후 재조회 불가"). 저장은 SHA-256 해시 배열(`twoFactorBackupCodes`).
- 판정: 명세대로이며 설계상 의도다. 다만 이 응답 자체가 브라우저 메모리와 네트워크를 통과하므로, 등록 화면 밖으로 로깅되지 않는지는 확인 대상이다 (이번 조사에서 `console`·`AdminLog` 기록은 보지 않았다 — 미확인).

---

## 3. 새 M1 열 (adminMemo·denyReason·restrictionReason) 의 노출

| 경로 | 노출 | 판정 |
|---|---|---|
| `admin/user.ts:272-` `getProfile` (M2 작업 트리) | 관리자 상세 화면에만 — 명시 select 에 포함 | 의도대로 (관리자 전용) |
| `members/[id]/page.tsx` → `MemberEditForm.tsx:192-204` | 관리자 화면 입력 칸 | 의도대로 |
| `admin/user.ts` `get` (잠재 노출, §1-1) | 전체 행에 포함 — 노출 가능 | **잠재 노출 (중간)** |
| `auditLogger` → `AdminLog.input` (`trpc.ts:96-117`) | `updateProfile` 입력 전체 (`restrictionReason`·`denyReason`·`adminMemo` 평문). `newPassword` 는 `SENSITIVE_KEY_PATTERN` 으로 마스킹 | 관리자 감사 로그에 남는다. 관리자 전용 로그 조회 화면으로 보이므로 의도 범위 안. 로그 화면이 `input` 을 그대로 보여 주는지는 미확인 |
| 로그인 응답 (`login.ts` 4.5 단계) | 사유·종료일 없음 (`failClosed` 의 `INVALID_CREDENTIALS`) | 안전 |

---

## 4. 판정 기준 (재현 가능하게)

- 대상 열 참조 탐색: `git grep -n "passwordHash\|twoFactorSecret\|twoFactorBackupCodes\|adminMemo\|denyReason\|restrictionReason" HEAD -- apps packages` (테스트·픽스처 제외). 이 목록에 있는 파일만 응답 경로로 본다.
- User finder 전수: `git grep -n "\.user\.\(findUnique\|findFirst\|findMany\)" HEAD -- apps/web/server/api apps/web/app apps/web/lib packages` (테스트 제외, 32개 파일 중 `user.count`·`update`·`create` 는 반환 형태별로 따로 확인).
- include 로 User 를 넓히는 곳: `git grep -n "author: true\|user: true\|member: true\|users: true\|sender: true\|receiver: true\|recipient: true\|deletedBy: true\|actor: true\|changedBy: true"` → 결과 없음 (`author: {select}` 형태만 존재).
- 클라이언트 직렬화: 세션 콜백(`callbacks.ts:238-249`) 과 authorize 반환(`config.ts:97-101`) 만이 Auth.js 로 나간다. 나머지는 tRPC 응답 또는 서버 컴포넌트 props 이다.

---

## 5. 권장 조치 (우선순위)

1. **`admin.user.get` 제거 또는 select 제한** (중간, 잠재). 호출처가 없으므로 제거가 가장 안전하다. M8 보안 점검 항목으로 기록 권장.
2. 2FA enroll 의 `secret`·백업 코드 응답이 화면 밖으로 로깅되지 않는지 확인 (낮음, 미확인).
3. `AdminLog.input` 에 평문 `adminMemo`·`restrictionReason`·`denyReason` 이 남는 것을 감사 정책으로 받아들일지 결정 (낮음, 결정 사항).

## 6. 미확인

- 외부 클라이언트(e2e 스크립트 등)가 `admin.user.get` 을 호출하는지 (`apps/web` 과 `packages` 만 확인).
- `admin.log.list` 화면이 `AdminLog.input` 을 그대로 보여 주는지.
- 2FA 응답 `secret` 이 브라우저 콘솔·로그로 나가는지 (이번 조사 범위 밖).
- `callbacks.ts:346-349` 가 반환한 행을 외부 응답에 싣는 경로가 없음을 호출 맥락으로만 판단했다. 전체 함수 흐름은 읽지 않았다.
