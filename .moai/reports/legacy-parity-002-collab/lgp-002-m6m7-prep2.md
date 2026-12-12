# lgp-002-m6m7-prep2 — SPEC-LEGACY-PARITY-002 M6·M7 사전 준비 (읽기 전용)

- 요청: moai → moai3. 기준 HEAD `0c6475e`. 작업 트리는 근거로 쓰지 않음.
- 대상: plan.md §M6 (85~95행), §M7 (96~104행). 근거: `lgp-002-m5m7-prep.md` 의 M6·M7 부분 + `lgp-002-m5-prep2.md` §4 재확인.
- 수행: `git show 0c6475e:<path>`, `git grep … 0c6475e`, `git cat-file -e`. 코드 수정·git 쓰기·테스트 실행·앱 기동·DB 질의 없음.
- 주의: 아래 "덮어쓰기 결함" 은 **코드 근거 판정**이다. 테스트를 실행해 재현하지 않았다 (§2.3 에 재현 테스트 설계).

---

## 0. 실행 명령과 실제 출력 (발췌)

```
$ git rev-parse --short 0c6475e → 0c6475e
$ git cat-file -e 0c6475e:<M6 파일 6개> → 전부 존재 (forms.tsx, settings/actions.ts, lib/auth/config.ts, packages/auth/src/login.ts, components/MemberTable.tsx, routers/admin/user.ts)

$ git show 0c6475e:apps/web/app/admin/members/settings/actions.ts | cat -n
  120  const UpdateLoginSettingsSchema = z.object({
  121    allowAutoLogin, autoLoginDuration, maxFailedAttempts, redirectAfterLogin      ← 4필드
  125  })
  131-136 safeParse({ allowAutoLogin, autoLoginDuration: … || 30, maxFailedAttempts: … || 5, redirectAfterLogin: … || 'last_page' })
  143     await caller.admin.settings.updateLogin(parsed.data)
  242-251 UpdateFeatureSettingsSchema.safeParse({ allowProfileImage, allowSignature, exposeInMemberSearch, allowMessages })   ← 4필드
  258     await caller.admin.settings.updateFeature(parsed.data)

$ git show 0c6475e:apps/web/server/api/routers/admin/settings.ts | cat -n
   86-95  LoginSettingsSchema: allowAutoLogin(default true), autoLoginDuration(30), maxFailedAttempts(5),
          redirectAfterLogin(default 'last_page'), failedAttemptWindowMinutes.default(10) [:92], invalidateOtherSessions.default(false) [:94]
  106-121 FeatureSettingsSchema: 4필드 + 7필드 (scrappedDocuments … nicknameLog), 전부 .default(true) [:114-120]
  501-548 updateLogin: $transaction 안 setSiteSetting 6회 (533-544: failedAttemptWindowMinutes, invalidateOtherSessions 포함)
  694-740 updateFeature: setSiteSetting 4회 (702-725) + for 루프 7회 (726-736)

$ git show 0c6475e:apps/web/lib/auth/config.ts | cat -n
  143-164 siteId 해석 + SiteSetting 조회 (maxFailedAttempts 키 158-161)
  167     // 저장된 값이 양의 정수일 때만 쓴다 … windowMinutes 는 저장 화면이 없어 건드리지 않는다.
  176-191 login(input, { prisma, config: { passwordPolicy:'normal', captchaEnabled, captchaSecretKey,
                                            captchaThreshold, autoRehashEnabled, maxErrorCount, siteTimezone } })
          ← windowMinutes 없음. invalidateOtherSessions 없음.

$ git show 0c6475e:packages/auth/src/login.ts | cat -n
   60  windowMinutes?: number;                     ← LoginConfig 타입에 이미 있음
  199-201 maxErrorCount ?? 5 · windowMinutes ?? 10 · windowStart = now − windowMinutes
  200  const windowMinutes = ctx.config.windowMinutes ?? 10;    ← (m5m7 prep 은 :160 이라 했으나 :200 이 맞다)

$ git show 0c6475e:packages/auth/src/session-revocation.ts | cat -n
   39-43  export type RevocationReason = 'STATUS_CHANGED' | 'ADMIN_FORCE_LOGOUT' | 'PASSWORD_CHANGED' | 'USER_LOGOUT_ALL';
   76-80  revokeAllSessions(userId, reason: RevocationReason, ctx)
   89-111 SessionRevocation.create + User.sessionsRevokedAt 갱신 + AuditLog SESSION_REVOKED
   138-     isSessionRevoked(userId, tokenIssuedAt, ctx) — sessionsRevokedAt 기준 비교

$ git show 0c6475e:apps/web/app/admin/members/settings/forms.tsx | cat -n | grep -n 'name="'
  364 allowAutoLogin · 379 autoLoginDuration · 394 maxFailedAttempts · 408 redirectAfterLogin      (LoginSettingsForm, :337~)
  626 allowProfileImage · 638 allowSignature · 650 exposeInMemberSearch · 662 allowMessages          (FeatureSettingsForm)

$ git show 0c6475e:apps/web/server/api/routers/admin/settings.test.ts | sed -n '291,316p'  (발췌)
  312  await caller.updateLogin({ ...before, maxFailedAttempts: 3, failedAttemptWindowMinutes: 5, invalidateOtherSessions: true });
  314  expect(after).toMatchObject({ … failedAttemptWindowMinutes: 5, invalidateOtherSessions: true })
  316  await expect(caller.updateLogin({ ...after, failedAttemptWindowMinutes: 0 })).rejects.toThrow();
  ← 테스트명 "LGP-002-LOGIN". 전체 객체를 넘긴다 → 폼 경로(4필드)를 타지 않는다.
  187 SETTINGS-FEATURE-003: updateFeature → 11키 전부 (전체 입력)
  131 SETTINGS-FEATURE-001: getFeature → 미저장 시 기본값
$ git grep -n "windowMinutes" 0c6475e -- apps/web (test 제외)
  config.ts:167 (주석) · auth-log.ts:47,48,100,141 (M3 삭제 하한 계산, 함수 인자)
$ git grep -n "member.login.failedAttemptWindowMinutes" 0c6475e -- apps/web  → auth-log.ts:21 (M3 가 키를 읽음), settings.ts:483,535-536
  ← 설정 키의 리더는 M3 (auth-log.ts:34-42) 뿐. login() 경로에는 없다.
$ git grep "bulk" … user.ts:458-462 → action enum ['suspend','deny','approve','delete'] — 그룹 배정 없음
$ git show 0c6475e:apps/web/app/admin/members/components/MemberTable.tsx | grep -n "bulk\|checkbox"
   55 bulkDeleteMutation = trpc.admin.user.bulk.useMutation  ·  95 bulkDeleteMutation.mutate  ·  159 type="checkbox"
$ git show 0c6475e:packages/auth/src/login.ts | grep -n "revokeAllSessions\|SUCCESS"  → SUCCESS 행 367 (트랜잭션 338~), revokeAllSessions 호출 없음
$ git grep revokeAllSessions 0c6475e -- packages apps (non-test):
  user.ts:779 (PASSWORD_CHANGED) · admin.ts:185 (STATUS_CHANGED) · admin.ts:284 (ADMIN_FORCE_LOGOUT) · autologin.ts:23 (import)
```

---

## 1. m5m7-prep 의 M6·M7 주장 재확인

| 항목 (prep 위치) | prep 주장 | 0c6475e 실측 | 판정 |
|---|---|---|---|
| LoginSettingsForm 필드 4개 (§2-1) | 364/379/394/408 | 364·379·394·408 | **유효** |
| 액션 스키마 4필드 `actions.ts:120-125` | 120-125 | 120-125 | **유효** |
| 액션 호출 `actions.ts:143` | 143 | 143 | **유효** |
| 라우터 6필드, `failedAttemptWindowMinutes` default 10 `:92`, `invalidateOtherSessions` default false `:94` | 86-95 / 92 / 94 | 86-95 / 92 / 94 | **유효** |
| `updateLogin` 6키 저장 `:533-543` | 533-543 | 533-544 (6번째 호출 끝 줄 544) | **유효** (1줄 차이) |
| 기능 탭 필드 4개 (§2-2) | 626/638/650/662 | 626·638·650·662 | **유효** |
| 기능 액션 4필드 `:246-251`, 호출 `:258` | 246-251 / 258 | 246-251 / 258 | **유효** |
| 라우터 기능 11필드 `:106-121`, 7종 `.default(true)` `:114-120` | 106-121 / 114-120 | 106-121 / 114-120 | **유효** |
| `updateFeature` 11키 저장 `:694-740`, for 루프 `:726-736` | 694-740 / 726-736 | 694-740 / 726-736 | **유효** |
| `config.ts:137` 이 `maxFailedAttempts` 를 읽는다 | 137 | **`:158-161`** (`maxFailedAttempts` 조회) | **줄 이동** |
| `config.ts:142` 주석 "windowMinutes 는 저장 화면이 없어…" | 142 | **`:167`** | **줄 이동** |
| `config.ts:151-166` login() 호출 config | 151-166 | **`:176-191`** | **줄 이동**. 내용(windowMinutes 미전달) **유효** |
| `login.ts:160` 이 `windowMinutes ?? 10` 을 쓴다 | 160 | **`:200`** (`:160` 은 dummy hash 주석) | **줄 정정** (내용은 유효) |
| `invalidateOtherSessions` HEAD 어디서도 안 읽음 (`git grep`: settings.ts 만) | 유효 (m5-prep2 §1 에서 "settings.ts:486 읽기" 로 정정됨) | settings.ts 읽기 + `settings.test.ts:310,314` 가 읽음 | **유효** — 로그인 판정 경로에서는 안 읽음 |
| `failedAttemptWindowMinutes` 의 소비처 | "로그인 경로에 도달 안 함" | **M3 가 `auth-log.ts:21,34-42` 에서 읽는다** (삭제 하한). 로그인 경로에는 여전히 없음 | **갱신**: 소비처가 하나 생겼다 (M3). 로그인 판정 주장은 유효 |
| `allowMessages` 소비처 `content/message.ts:43,80` | 43, 80 | 파일 존재 확인 (`git grep`). 줄 번호는 이번에 재확인 안 함 | 미재확인 |
| 기능 7종 소비처 없음 (`settings.ts:112-113` 주석) | 112-113 | 112-113 (주석 확인) | **유효** |

m5-prep2 §4 재확인과의 관계: M6·M7 판정 중 `invalidateOtherSessions` "읽는 곳 없음" 은 m5-prep2 에서 이미 정정되었다. 이번 정정은 `failedAttemptWindowMinutes` 의 **M3 소비처**와 **config.ts/login.ts 줄 번호**다.

**폐기된 주장**: 없음 (줄 번호와 소비처 갱신만).

---

## 2. M6·M7 결함 — "로그인·기능 탭 저장이 M1 신규 키를 기본값으로 덮어쓴다"

### 2.1 판정: **재현됨 (코드 근거)**

**D1 — 로그인 탭**
- 폼은 4필드만 보낸다 (`forms.tsx:364-408`).
- 액션 스키마도 4필드다 (`actions.ts:120-125`), 파싱 후 `parsed.data` 는 4필드 (`:143`).
- tRPC `updateLogin` 입력은 `LoginSettingsSchema` (`settings.ts:86-95`) 이고, 누락된 `failedAttemptWindowMinutes`(`:92`)·`invalidateOtherSessions`(`:94`) 는 zod `.default` 로 **10 / false** 가 된다.
- `updateLogin` 은 6키 전부 `setSiteSetting` 한다 (`:533-544`).
- **결과**: 관리자가 시간창을 5로 저장한 뒤 로그인 탭을 다른 값으로 저장하면 시간창은 10으로 돌아간다. 2차 결함: 세션 무효화 설정도 매 저장마다 false 가 된다.

**D2 — 기능 탭**
- 폼은 4필드만 보낸다 (`forms.tsx:626-662`), 액션도 4필드다 (`actions.ts:246-251`).
- 라우터 `FeatureSettingsSchema` 의 7종 (`settings.ts:114-120`) 은 `.default(true)` 다.
- `updateFeature` 는 11키 전부 저장한다 (`:726-736` 루프 포함).
- **결과**: 기능 탭을 저장할 때마다 방문자 회원 메뉴 7종이 **전부 true** 로 덮인다. 관리자가 꺼 둔 메뉴가 다음 저장에서 다시 켜진다.

**화면 쪽에서 더 깊은 문제**: 액션 스키마(`actions.ts`)가 4필드만 통과시키므로, 라우터 입력을 전체 객체로 바꾸는 것만으로는 부족하다. **폼 필드와 액션 스키마를 함께 늘려야** 저장값이 보존된다. 기본값 대신 "저장된 현재값을 기본으로" 병합하는 방식도 가능하다 (설계 선택, §5 항목 참조).

### 2.2 왜 기존 테스트가 잡지 못하나

- `settings.test.ts:312` (`LGP-002-LOGIN`) 은 `...before` 로 **전체 객체**를 넘긴다. 폼 경로(4필드)를 타지 않는다.
- `settings.test.ts:187` (SETTINGS-FEATURE-003) 도 11키 **전체 입력**이다.
- `settings.test.ts:281` (`caller.updateFeature(off)`) 도 전체 입력으로 보인다 (파일 본문 전체는 미확인).
- 결과적으로 **4필드 입력 경로를 호출하는 테스트가 0건**이다. 결함은 테스트가 통과하는 상태에서 살아 있다.

### 2.3 재현 테스트 설계 (실행하지 않음 — 착수 시 작성)

| ID | 수준 | 시드 | 호출 | 기대 (AC) | HEAD 예상 |
|---|---|---|---|---|---|
| R1 | 라우터 (`settings.test.ts` 와 같은 방식) | `member.login.failedAttemptWindowMinutes = 5` | `caller.updateLogin({ allowAutoLogin, autoLoginDuration, maxFailedAttempts, redirectAfterLogin })` (폼과 같은 4필드) | 저장 후 `5` 유지 | **10** → 재현 |
| R2 | 라우터 | `member.feature.scrappedDocuments = false` | `caller.updateFeature({ 폼 4필드 })` | `false` 유지 | **true** → 재현 |
| R3 | 서버 액션 (`actions.ts`) | 시드 동일 | `updateLoginSettingsAction(prev, formData)` (formData 4키) | R1 과 같음 | 액션 스키마 4필드 → 재현 (단 next headers 모킹 필요) |
| R4 | 라우터 | 7종 전부 `false` 시드 | 4필드 입력 후 7종 조회 | 7종 `false` 유지 | 7종 `true` → 재현 |

- R1·R2 가 빨간색이면 결함이 살아 있다는 증거다. 수정 후에는 녹색이어야 한다 (AC 검증 항목).
- 현재 테스트 파일 구조상 R1·R2 는 `settings.test.ts` 에 4필드 케이스를 **추가**하는 형태가 가장 작다.

### 2.4 M6 AC-017 에 관한 추가 관찰 (AC 문장 보완 제안)

- AC-017 의 시나리오 2 (실패 0·6·12분, 12분 30초에 로그인 → 성공) 는 **시간창 5분과 기본 10분을 구분하지 못한다.** 계산: 5분창 → 12분 1건 → 성공. 10분창 → 6·12분 2건 → 3회 미만이므로 성공. 두 경우 모두 성공이다.
- 시간창 전달을 구분하는 케이스는 **실패 8·7·6분 전 3건, 지금 로그인** 이다. 5분창 → 0건 → 성공. 10분창 (HEAD 기본값) → 3건 → `RATE_LIMITED`. 이 케이스가 "저장된 시간창이 판정에 쓰인다"를 직접 증명한다. → **AC 에 이 케이스를 추가할 것을 제안** (결정은 사용자/오케스트레이터).

---

## 3. M6 — AC 별 테스트 시나리오 초안

plan §M6 대상: REQ-MEMB-017·018·019. AC 본문: `acceptance.md` (0c6475e) 210~240행 확인.

### 3.1 AC-MEMB-017 — 로그인 실패 집계 횟수·시간창 (REQ-MEMB-017)

| # | 시나리오 | 기대 | HEAD 상태 | 수정 지점 |
|---|---|---|---|---|
| 017-S1 | 최대 3회·시간창 5분 저장 → 0·1·2분 실패, 3분 성공 로그인 | `RATE_LIMITED` | 시간창 10분이 쓰여도 같은 결과 (3건 모두 창 안) — **구분력 없음** | — |
| 017-S2 | 0·6·12분 실패 → 12분 30초 성공 | 성공 | 10분창에서도 성공 — **구분력 없음** (§2.4) | — |
| 017-S3 | **(추가 제안)** 8·7·6분 전 실패 3건 → 지금 성공 | 5분창: 성공 / 10분창: `RATE_LIMITED` | **10분 → `RATE_LIMITED`** → 결함 재현 | `config.ts` 에 `windowMinutes` 전달 |
| 017-S4 | 최대 4회로 바꿔 저장 → 017-S1 로그인 | 성공 | `maxErrorCount` 는 이미 전달됨 (`config.ts:168-172`, `login.ts:199`) → 충족 | 없음 (회귀 확인) |
| 017-S5 | 시간창 0·음수 저장 | 라우터 거부 (`settings.test.ts:316` 와 같은 형태) | `z.number().int().positive()` (`settings.ts:92`) → 충족 | 없음 |

- 검증 명령 (AC 문서)의 HEAD 실측: `git grep -nE "^\s*windowMinutes\b|\bwindowMinutes\s*:" 0c6475e -- apps/web` → **1건** `apps/web/server/api/routers/admin/auth-log.ts:47` (`function minPurgeDaysFor(windowMinutes: number)`, M3 코드). AC 가 전제한 "작성 시점 0건" 과 다르다. `config.ts` 에는 `windowMinutes` 속성 지정이 없다 (`config.ts:167` 주석만).
  - 따라서 이 grep 은 M6 완료를 판정하지 못한다 (M3 의 함수 인자가 이미 1건을 채운다). 판정 기준을 `apps/web/lib/auth/config.ts` 의 속성 지정 1건 이상으로 한정할 것을 제안한다.
- 테스트 파일: `packages/auth/src/login-rate-limit.test.ts` 확장 (fake timer), `apps/web/lib/auth/authorize-max-error.test.ts` 회귀 (기존 테스트, 계속 통과해야 함).

### 3.2 AC-MEMB-018 — 로그인 시 다른 세션 무효화 (REQ-MEMB-018)

| # | 시나리오 | 기대 | HEAD 상태 | 수정 지점 |
|---|---|---|---|---|
| 018-S1 | 설정 on, 브라우저 1 로그인 → 브라우저 2 로그인 | 브라우저 1 세션 무효화 | 로그인 경로에 `revokeAllSessions` 호출 없음 (`login.ts` grep 0건) → **미구현** | `login.ts` (성공 경로, SUCCESS 행 근처 `:338-367`) |
| 018-S2 | 설정 off | 두 세션 모두 유지 | 현재 항상 유지 → 충족 | 없음 |
| 018-S3 | 설정 on 에서 새로 발급되는 세션이 무효화되지 않음 | 로그인한 본인 세션 유지 | 미정 (순서 설계 필요) | 아래 주의 |

- **필요한 변경 (사실)**:
  1. `session-revocation.ts:39-43` 의 `RevocationReason` 에 새 값 추가 (예: `LOGIN_ELSEWHERE`). **이 파일은 M6 파일 목록에 없다** (§5 보완).
  2. `LoginConfig` 에 `invalidateOtherSessions` 추가 (타입 `login.ts:60` 근처) + `config.ts` 가 DB 에서 읽어 전달.
  3. 성공 경로에서 설정이 켜졌을 때 `revokeAllSessions(userId, reason, { prisma, actorId })` 호출.
- **주의 (설계 확인 필요)**: `isSessionRevoked(userId, tokenIssuedAt)` 는 `tokenIssuedAt < sessionsRevokedAt` 로 판정한다 (`session-revocation.ts:138-`). 따라서 **새 세션 토큰은 무효화 시각 이후에 발급돼야** 본인 세션이 살아남는다. 같은 트랜잭션 안에서 무효화 후 발급 순서가 맞는지 확인이 필요하다 (미검증).
- 검증 (AC): 로그인 테스트 2케이스 (`revokeAllSessions` 호출 여부 spy) + 브라우저 2개 절차 (수동).

### 3.3 AC-MEMB-019 — 일괄 그룹 배정 (REQ-MEMB-019)

| # | 시나리오 | 기대 | HEAD 상태 | 수정 지점 |
|---|---|---|---|---|
| 019-S1 | 회원 2명 선택 → 그룹 "정회원" 일괄 적용 | 두 회원 그룹 변경, AdminLog 1건 | `bulk` 의 action enum 은 `suspend|deny|approve|delete` 뿐 (`user.ts:462`) → **그룹 배정 없음** | `user.ts` `bulk` 확장 또는 새 프로시저 |
| 019-S2 | 처리 중 오류 → 둘 다 안 바뀜 | 트랜잭션 롤백 | `bulk` 본문의 트랜잭션 여부 미확인 (§5) | `user.ts` |
| 019-S3 | UI: 체크박스 선택 → 그룹 드롭다운 → 적용 | 목록 갱신 | `MemberTable.tsx` 는 체크박스 (`:159`), bulk 삭제 mutate (`:95`) 만 있음 → **그룹 드롭다운 없음** | `MemberTable.tsx` |
| 019-S4 | 최대 100명 (zod `max(100)`, `user.ts:461`) | 101명 거부 | 충족 | 없음 |

- 검증 (AC): `admin.user.bulk`(또는 새 프로시저) 테스트 — 정상·롤백 2케이스.
- AdminLog 1건: auditLogger 가 mutation 당 1건을 남기므로 (`trpc.ts:96-120`) 일괄 1회 호출이면 1건이다. 단 M8 의 target 공급 (`user:…`/`group:…`) 과 얽힌다.

---

## 4. M7 — AC 별 테스트 시나리오 초안

plan §M7 대상: REQ-MEMB-010. 결정 기록 (plan.md): 이 SPEC 은 토글 7종의 설정 키·관리자 탭·저장을 맡고, 방문자 노출은 SPEC-008 이 맡는다.

### AC-MEMB-010 — 회원 기능 토글 저장 (REQ-MEMB-010)

| # | 시나리오 | 기대 | HEAD 상태 | 수정 지점 |
|---|---|---|---|---|
| 010-S1 | 저장 이력 없음 → 기능 탭 열기 | 토글 7개 모두 켜짐 | 기능 탭에 **4개 토글만** 있다 (`forms.tsx:626-662`). 7종 UI **없음** → 미충족 | `forms.tsx` FeatureSettingsForm |
| 010-S2 | 7개 끄고 저장 → 새로고침 → 설정 조회 7키 `false` | 7키 모두 `false` | 액션이 7종을 보내지 않아 zod 기본값 `true` (`settings.ts:114-120`, `actions.ts:246-251`) → **HEAD 에서 실패 (덮어쓰기, §2)** | `forms.tsx`, `actions.ts`, `settings.ts` |
| 010-S3 | 하나만 다시 켜고 저장 → 그 키만 `true` | 해당 키만 `true`, 나머지 `false` | 현재 불가 (7종 UI 없음 + 덮어쓰기) | 동일 |
| 010-S4 | 설정 스키마 키 7종, 미저장 시 기본 `true` | 테스트 충족 | `SETTINGS-FEATURE-001` (`settings.test.ts:131`) 존재 → 충족 | 없음 |
| 010-S5 | 저장 재조회 라우터 테스트 (7키) | 7키 false 왕복 | 전체 입력 테스트 (`SETTINGS-FEATURE-003`, :187) 는 있음. **4필드 입력 경로 없음** | 테스트 추가 (R2, R4) |
| 010-S6 | 방문자 메뉴 숨김 | 본 SPEC 밖 (SPEC-008) | 제외 | — |

- 설정 키 목록은 progress.md 에 기록해 SPEC-008 이 읽게 한다 (plan §M7). 키 7종 이름 (`member.feature.scrappedDocuments` 등)은 `settings.ts:726-733` 에서 확인.

---

## 5. 수정 파일 목록과 겹침 판정

M4 확정 목록은 `lgp-002-m4-prep2.md` §6.5, M5 목록은 `lgp-002-m5-prep2.md` §3 기준.

| 파일 | M6 | M7 | 사유 | M4 겹침 | M5 겹침 | 기타 겹침 |
|---|---|---|---|---|---|---|
| `apps/web/app/admin/members/settings/forms.tsx` | 수정 (시간창 입력, 로그인 탭) | 수정 (토글 7종 UI) | 폼 필드 추가 | 없음 | 없음 | **M6↔M7 같은 파일** — 직렬화 필요 |
| `apps/web/app/admin/members/settings/actions.ts` | 수정 (로그인 스키마 +2) | 수정 (기능 스키마 +7) | 4필드 → 전체 | 없음 | 없음 | **M6↔M7 같은 파일** |
| `apps/web/server/api/routers/admin/settings.ts` | 수정 (필요 시 병합 로직) | 수정 (필요 시 병합 로직) | 덮어쓰기 해결 방식에 따라 | 없음 | 없음 | **M6↔M7 같은 파일**, **M8 겹침** (M8 이 `updateLogin`/`updateFeature` 에 감사 target 을 붙이면 같은 파일을 건드림) |
| `apps/web/lib/auth/config.ts` | 수정 (`windowMinutes`, `invalidateOtherSessions` 를 login config 에 전달) | 없음 | AC-017, 018 | **M4 제외 목록 아님 — 겹침 없음** (M4 의 `point/config.ts` 와 다른 파일) | 없음 | 없음 |
| `packages/auth/src/login.ts` | 수정 (성공 경로 세션 무효화, 시간창 소비는 이미 있음) | 없음 | AC-018 | **M4 겹침**: M4 확정안에 `login.ts (M3 뒤)` 가 있다 → **M4 완료 후 M6 착수** (또는 M4 가 이 파일의 로그인 훅을 건드리는지 확인 후 순서 정함) | 없음 | 없음 |
| `packages/auth/src/session-revocation.ts` | 수정 (`RevocationReason` 에 값 추가) | 없음 | AC-018 | 없음 | 없음 | **M6 목록에 없던 파일 — 보완 필요** |
| `apps/web/server/api/routers/admin/user.ts` | 수정 (`bulk` 에 그룹 배정) | 없음 | AC-019 | 없음 | 없음 (M5 는 user.list 를 재사용, 수정 안 함) | **M8 겹침**: `bulk` 에 감사 target 이 붙는다 (AC-023 `user:<id>`). M6 이 먼저 바뀌고 M8 이 맞춰야 함 |
| `apps/web/app/admin/members/components/MemberTable.tsx` | 수정 (그룹 드롭다운) | 없음 | AC-019 UI | 없음 | 없음 | 없음 |
| `apps/web/lib/auth/authorize-max-error.test.ts` | 회귀 확인 (수정 안 함 원칙) | 없음 | AC-017 | 없음 | 없음 | 없음 |
| `packages/auth/src/login-rate-limit.test.ts` | 확장 (017-S3) | 없음 | AC-017 | 없음 | 없음 | 없음 |
| `apps/web/server/api/routers/admin/settings.test.ts` | 추가 (R1~R4) | 추가 (R2, R4) | 결함 재현 테스트 | 없음 | 없음 | **M6↔M7 같은 파일** |

### 5.1 요약

- **M4 와 겹침 (직렬화 필요)**: `packages/auth/src/login.ts` 하나. M4 가 먼저 끝난 뒤 M6 가 들어가거나, M4 의 로그인 변경 범위를 확인한 뒤 순서를 정한다.
- **M5 와 겹침**: 없음. (M5 의 `user.list` 재사용은 `user.ts` 를 건드리지 않는다.)
- **M6 ↔ M7**: `forms.tsx`, `actions.ts`, `settings.ts`, `settings.test.ts` 네 파일. 한 사람이 순서대로 하거나 한 PR 로 묶는 것이 안전하다.
- **M8 와 겹침**: `user.ts` (bulk 감사 target), `settings.ts` (감사 target). M6·M7 이 먼저 끝나야 M8 의 target 공급 작업이 같은 줄을 건드리지 않는다.
- **plan 누락 보완 제안**: `packages/auth/src/session-revocation.ts` (AC-018 의 reason 값 추가) 를 M6 파일 목록에 추가할 것.

### 5.2 덮어쓰기 결함 해결 방식 (설계 선택, 결정 필요)

- (a) **폼 필드 + 액션 스키마 확장**: 모든 키를 폼에 두고 액션이 전부 보낸다. 명시적이고 AC 와 맞다. 단 M7 의 7토글을 폼에 넣어야 한다.
- (b) **라우터에서 기본값 대신 저장된 현재값 병합**: 입력에 없는 키는 DB 값을 유지한다. 폼 변경이 적지만, zod `.default` 를 없애고 병합 로직을 넣어야 한다.
- 두 방식 중 어느 쪽이든 **R1~R4 테스트가 먼저 빨갛게 재현**되어야 한다.

---

## 6. 미검증 (Gaps)

- **재현 실행 안 함**: §2 의 덮어쓰기 결함은 zod 기본값 규칙과 4필드 입력 경로에 근거한 코드 판정이다. R1~R4 를 실행하지 않았다 (테스트 실행 금지 조건).
- `settings.test.ts:281` (`caller.updateFeature(off)`) 의 입력 형태 — 전체 객체인지 확인하지 않았다.
- `content/message.ts:43,80` 의 `allowMessages` 소비 줄 번호 재확인 안 함.
- `FeatureSettingsForm` 함수 시작 줄 (599) 재확인 안 함 (필드 줄 626~662 만 확인).
- `user.ts` `bulk` (458~) 본문의 **트랜잭션 여부**와 롤백 동작 미확인 — AC-019-S2 판정 불가.
- `session-revocation` 의 `isSessionRevoked` 가 로그인 세션 토큰 발급 시각을 어떻게 얻는지, 그리고 무효화 후 새 토큰 발급 순서가 맞는지 미확인 (§3.2 주의).
- Server Action 의 IP·2FA 가드가 tRPC 미들웨어를 통해 적용되는지는 m5m7-prep 의 Gap 2 와 같다 — 이번에도 미확인.
- `packages/auth/src/login-rate-limit.test.ts`, `authorize-max-error.test.ts` 본문 미확인 (존재만 확인).
- M6 의 "다른 세션 무효화" 와 M8 의 감사 target 이 같은 `RevocationReason` 과 관계있는지 미확인.
