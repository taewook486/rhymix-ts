# lgp-002-m3-review — M3 커밋 53c1a3f 검토 (읽기 전용)

- 요청: moai → moai3. 대상 커밋 `53c1a3f` (feat: M3 인증 로그 화면·기록 기간 삭제), 11파일.
- 기준: `git show 53c1a3f:<path>` · `git show 53c1a3f --stat` · `git grep … 53c1a3f`. 코드 수정·git 쓰기·테스트 실행·DB 질의 없음.
- 주의: 테스트는 돌리지 않았다. 커밋 메시지의 "vitest 7파일 93건 통과" 는 **미검증**(§5).

---

## 0. 실행 명령과 실제 출력 (발췌)

```
$ git show --stat 53c1a3f
 apps/web/app/admin/members/auth-log/PurgeForm.tsx      | 66
 apps/web/app/admin/members/auth-log/actions.test.ts    | 100
 apps/web/app/admin/members/auth-log/actions.ts         | 66
 apps/web/app/admin/members/auth-log/page.test.tsx      | 135
 apps/web/app/admin/members/auth-log/page.tsx           | 203
 apps/web/app/admin/members/nickname-log/page.tsx       | 13 +-
 apps/web/server/api/routers/admin/auth-log.test.ts     | 278
 apps/web/server/api/routers/admin/auth-log.ts          | 156
 apps/web/server/api/routers/admin/index.ts             | 2 +
 apps/web/server/api/routers/admin/user.nickname-purge.test.ts | 105
 apps/web/server/api/routers/admin/user.ts              | 22
 11 files changed, 1145 insertions(+), 1 deletion(-)

$ git show 53c1a3f:apps/web/server/api/routers/admin/auth-log.ts | cat -n
   19  const DAY_MS = 24 * 60 * 60 * 1000;
   20  const DEFAULT_WINDOW_MINUTES = 10;
   22  const MEMBER_MATCH_LIMIT = 500;
   35-41 readWindowMinutes: site.findFirst(orderBy id asc) → siteSetting 'member.login.failedAttemptWindowMinutes'; 양의 정수면 그 값, 아니면 10
   45-47 minPurgeDaysFor(w) = Math.max(1, Math.ceil(w / 1440))
   57    page: z.number().int().min(1)            pageSize: max(200)
   79-83 memberOr 가 있으면 user.findMany({ where: { OR: memberOr }, take: MEMBER_MATCH_LIMIT })   ← orderBy 없음
   84-85 ids 가 있으면 or.push({ identifier: { in: ids } })
   89    and.push(or.length > 0 ? { OR: or } : { id: { in: [] } })
   141   .input(z.object({ days: z.number().int() }))          ← 상한 없음
   143   minDays = minPurgeDaysFor(await readWindowMinutes(ctx))
   144-149 if (input.days < minDays) throw BAD_REQUEST
   150   const cutoff = new Date(Date.now() - input.days * DAY_MS)
   151-153 loginAttempt.deleteMany({ where: { createdAt: { lt: cutoff } } })

$ git show 53c1a3f:apps/web/app/admin/members/auth-log/actions.ts | cat -n
   22-24 PurgeInputSchema: z.coerce.number({message}).int(...)
   26-32 parseDays: 빈 값 → 에러 문구, safeParse 실패 → issues[0].message
   40-48 try { caller.admin.authLog.purge } catch { TRPCError → err.message ; 그 외 → 고정 문구 }
   43    revalidatePath(...) 가 try 안에 있음
   51-65 purgeNicknameLogAction: 같은 구조, caller.admin.user.nicknameLog.purge

$ git show 53c1a3f -- apps/web/server/api/routers/admin/user.ts | (발췌)
   +  purge: protectedAdminProcedure.input(z.object({ days: z.number().int() }))
   +    if (input.days < 1) throw BAD_REQUEST
   +    cutoff = new Date(Date.now() - input.days * 24*60*60*1000)
   +    nicknameChangeLog.deleteMany({ where: { changedAt: { lt: cutoff } } })   ← 상한 없음

$ git show 53c1a3f:apps/web/app/admin/members/auth-log/page.tsx | cat -n | grep minPurge
  137  <PurgeForm action={purgeAuthLogAction} minDays={data.minPurgeDays} label="인증 로그" />

$ git show 53c1a3f:apps/web/server/api/routers/admin/settings.ts | cat -n | sed -n '92p;535,536p'
   92  failedAttemptWindowMinutes: z.number().int().positive().default(10),
  535-536 setSiteSetting(..., 'member.login.failedAttemptWindowMinutes', input.failedAttemptWindowMinutes)
   → 저장 타입이 number 이므로 readWindowMinutes 의 typeof === 'number' 판정은 맞다.

$ git show 53c1a3f:apps/web/server/api/routers/admin/auth-log.test.ts | grep -n "it("   (발췌)
   83  최신순 / 기본 50건          97  결과 유형 필터 (실패 2건)     115 페이지 2 skip
  123 닉네임 검색 → 아이디·이메일 identifier 후보   139 IP 검색은 회원 조회 안 함
  149 회원 일치 없음 → 0건 (항상 거짓 조건)           160 일치 회원 붙이기 / null
  187 minPurgeDays (10분→1, 2880분→2)                195 비관리자 거부
  213 경계: 지금−30일, lt                              226 30일 1분 / 29일 23시간 59분
  240 0일 거부                                         246 2880분: 1일 거부·2일 수락
  258 시간창 비정상 → 기본 10분                        271 성공 삭제는 AdminLog
$ grep "take\|MEMBER_MATCH\|500" auth-log.test.ts → take 는 page 조회 테스트(:93, :120)에만 있음. 500 상한 테스트 없음.
$ grep "it(" user.nickname-purge.test.ts → 경계(65), 0일 거부(77), 1일 수락(83), 비관리자(89), AdminLog(95)

$ node -e '(날짜 산술만, DB 없음)'
  100000000 -271764-03-31T06:29:26.435Z
  2500000   -004818-03-07T06:29:26.438Z
  10000000  -025353-11-17T06:29:26.438Z
  1e+300    Invalid Date
```

---

## 1. AC-MEMB-009 (기록 기간 삭제) 대조

| AC 요구 | 구현 | 판정 |
|---|---|---|
| 기준 시각 = 지금 − N×24시간, 그보다 이른 행만 삭제 (`lt`) | `auth-log.ts:150-152` | **충족** (테스트 213) |
| 40일 3건 + 30일 1분 1건 삭제, 29일 23시간 59분 과 오늘 행은 남음 | 같은 로직 (30일 1분 경과 > 기준 → 삭제, 29d23h59m → 남음) | **충족** (테스트 226). 단 **테스트가 실제 행 집합을 넣고 "4건 삭제"를 단언하는지는 미확인** (§5) |
| 0일 입력 두 기록 모두 거부 | auth-log: `minDays` 1 (`:144`), nickname: `days < 1` (`user.ts`) | **충족** (테스트 240, nickname 77) |
| 시간창 2880분 → 인증 로그 1일 거부, 2일 수락 | `minPurgeDaysFor(2880)` = ceil(2880/1440)=2 → 1일 거부 (`:144`) | **충족** (테스트 246) |
| 닉네임 기록에도 같은 규칙 | nickname 최소 1일 고정 (시간창 무관, design.md D4 로 명시) | **충족** — AC 문장 "같은 규칙"과 **해석 차이**: AC 는 시간창 규칙을 닉네임에도 적용하는 것으로 읽힐 수 있다. 닉네임 기록은 로그인 실패와 무관하므로 1일 고정이 맞다는 근거가 design.md 에 있음. 사용자 확인 권장 |
| 입력 상한 없음 | 없음 | 아래 **F1** |
| AdminLog 행 | `auditLogger` 로 기록 (테스트 271, nickname 95) | 충족 (AC-023 의 target 은 M8) |

**minPurgeDaysFor 판정**: 시간창 10분 → 1일, 1441분 → 2일, 2880분 → 2일. 식이 AC 예시와 맞다. 시간창 기본값 10 과 login.ts 기본값(`ctx.config.windowMinutes ?? 10`)이 일치한다. 저장값이 `number` 이므로 `typeof v === 'number'` 판정도 맞다 (`settings.ts:535-536`).

## 2. AC-MEMB-008 (인증 로그 화면) 대조

| AC 요구 | 구현 | 판정 |
|---|---|---|
| 결과 유형 "실패(INVALID_CREDENTIALS)" 필터 → 실패 2건만 최신순 | `and.push({result})` (`:63`), `orderBy createdAt desc, id desc` (`:98`) | **충족** (테스트 97, 83) |
| 각 행에 시각·IP·식별자·결과·일치 회원 | `items` 매핑 `:121-128` | **충족** |
| 닉네임 검색 → 그 회원 아이디·이메일로 시도한 기록 | memberOr → `identifier in ids` (`:73-85`) | **충족** (테스트 123) — 단 **500명 상한 영향은 F2** |
| 일치 회원 없으면 0건 | `id: { in: [] }` (`:89`) | **충족** (테스트 149). 설계 자체는 옳다 (아래 §3) |

## 3. 요청 항목별 답

### 3-1. days 상한 없음 → Date 가 깨지는가 (F1)

- `auth-log.ts:141` 과 `user.ts` nicknameLog.purge 의 `z.number().int()` 는 상한·하한(하한은 프로시저 로직)이 있으나, **상한이 없다**.
- 날짜 산술 (node, DB 없음): `1e8` 일 → 연도 −271764 (JS `Date` 로는 유효). `1e300` 일 → **Invalid Date**.
- `z.number().int()` 는 `1e300` 을 통과시킨다 (정수이므로).
- **DB 단계 (추정, 미검증)**: Prisma `DateTime` 은 PostgreSQL `timestamp` 이다. PostgreSQL 은 기원전 4713년 이전을 받지 않으므로, 약 2.4×10⁶ 일 이상이면 cutoff 가 범위를 벗어나 DB 에러가 날 것으로 보인다. 이 추정은 실행하지 않았다.
- **결과**: 삭제 **데이터 손실은 없다** (범위 밖 cutoff 는 아무 행도 지우지 않거나 에러). 문제는 (a) 큰 값에서 원인 불명의 에러, (b) 서버 액션이 비-TRPC 에러를 고정 문구로 감춤 (`actions.ts:47`).
- 수정안 (제안, 적용 안 함): 두 입력에 `.max(N)` 추가 (N 은 보관 정책에 맞게, 예: 36500). 테스트에 상한 초과 케이스 추가.

### 3-2. 검색 500명 제한의 영향 (F2) — 실제 문제

- `auth-log.ts:79-83`: `user.findMany({ where: { OR: memberOr }, take: 500 })` 에 **orderBy 가 없다**. 500명을 넘으면 DB 가 고르는 임의 500명만 쓰인다.
- 그 밖의 회원은 `identifier in ids` 에 들어가지 않는다. **오류 없이 결과가 빠진다.** 예: 닉네임에 흔한 글자를 넣어 600명이 맞으면, 100명의 시도 기록이 조용히 누락된다.
- 테스트는 없다 (`take` 는 page 조회 테스트 :93, :120 에만 있음). AC-008 의 예시 (특정 닉네임 1명)는 통과한다. 그러나 **넓은 검색에서 누락을 알릴 방법이 없다.**
- 수정안 (제안): (a) `orderBy` 를 고정하고 `length === MEMBER_MATCH_LIMIT` 이면 "일부만 표시" 플래그를 응답에 싣는다, 또는 (b) 상한을 없애고 `identifier` 를 회원 쪽 서브쿼리로 바꾼다. 결정은 사용자/오케스트레이터 몫.

### 3-3. 서버 액션 오류 처리

- `parseDays` (`actions.ts:26-32`): 빈 값·비정수·숫자 아님을 zod 메시지로 돌려준다. 양호.
- `try/catch` (`:40-48`): `TRPCError` 는 `err.message` 를 그대로 보여준다 (최소 일수 안내 문구가 여기로 나온다). 그 밖의 에러는 고정 문구. 양호.
- **F3 (낮음)**: `revalidatePath` 가 `try` 안에 있어, 삭제는 성공했는데 `revalidatePath` 가 던지면 사용자는 "삭제 중 오류"를 본다 (실제로는 삭제됨). 드물지만 재시도를 부추긴다. `revalidatePath` 를 `try` 밖으로 빼거나 삭제 결과를 먼저 반환하는 쪽이 맞다.
- **F4 (정보)**: `auth-log/actions.ts` 는 `'use server'` 파일에서 `PurgeState` 인터페이스를 export 한다. 타입만이라 문제 없다.

### 3-4. 기타 확인

- **F5 (낮음)**: `readWindowMinutes` 는 `site.findFirst(orderBy id asc)` 로 사이트를 고른다 (`auth-log.ts:35-36`). 설정 저장 쪽은 `ctx` 의 siteId 를 쓴다. 단일 사이트에서는 같다. 멀티 사이트에서는 어긋날 수 있다. 현재 범위에서는 문제 없음.
- **F6 (정보)**: `index.ts` 에 `authLog` 마운트 (`+authLog: adminAuthLogRouter`). 확인됨.
- **F7 (정보)**: `nickname-log/page.tsx` 는 `PurgeForm` 을 `minDays={1}` 로 준다. 서버 쪽 판정과 일치한다.

## 4. 같은 형태의 결함 전수 조사 (OR/AND 배열, 빈 배열 → 전체 일치)

### 4-1. 범위와 방법

- `git grep -n -E "\b(OR|AND)\s*:" 53c1a3f -- apps/web packages ':!*.test.*' ':!*.spec.*'` → **13건**.
- 배열을 조건부로 채우는 곳 (빈 배열이 `where` 에 들어갈 수 있는 경로):

| 위치 | 빈 배열 가능? | 빈 것이 **"결과 없음"이어야** 하나 | 판정 |
|---|---|---|---|
| `apps/web/server/api/routers/admin/auth-log.ts:68` `or` | **가능** (f ∈ {userId,email,userName,nickName} 이고 일치 회원 0명) | 예 | `:89` 에서 `id in []` 로 **막음 — 정상** |
| `auth-log.ts:73` `memberOr` | 빈 배열이면 `:78` 에서 건너뜀 | — | 정상 |
| `auth-log.ts:84-85` `ids` | 빈 배열이면 `:85` 에서 건너뜀 | — | 정상 |
| `auth-log.ts:62-63,92` `and` (`AND`) | 빈 배열 가능 | **아니오** — 조건 없음 = 전체 목록이 맞다 | 정상 |
| `auth-log.ts:111` `OR: [{userId:{in:identifiers}}, …]` | 리터럴 2개, `in` 의 배열만 빔 | — | `:109` 에서 `identifiers.length>0` 가드. 정상 |
| `packages/auth/src/signup.ts:333-338` `dupOr` | **불가능** (항상 2개 이상) | — | 정상 |
| `apps/web/server/api/routers/admin/document.ts:360-370` | 리터럴 2개, `search` 있을 때만 | — | 정상 |
| `apps/web/server/api/routers/admin/module.ts:79-86` | 리터럴 2개, `q` 있을 때만 | — | 정상 |
| `packages/auth/src/login.ts:281-284` | 리터럴 2개 | — | 정상 |
| `packages/auth/src/login.ts:294` | 리터럴 2개 | — | 정상 |
| `packages/auth/src/password-reset.ts:78` | 리터럴 2개 | — | 정상 |
| `packages/auth/src/signup.ts:311-314` | 리터럴 2개 | — | 정상 |
| `apps/web/server/api/routers/admin/group.ts:158` `AND: [{…},{…}]` | 리터럴 2개 | — | 정상 |

**결론: 빈 배열 → 전체 일치 경로는 이 코드베이스에서 `auth-log.ts` 의 `or` 한 곳뿐이며, 그 곳은 이미 막혀 있다.** 다른 곳은 전부 리터럴 2개 이상이거나 `if`로 가드된다.

### 4-2. 조사의 한계 (미검증)

- 키 이름 `OR`/`AND` 만 잡았다. `where.OR = …` 같은 속성 대입, 스프레드로 만든 `{ OR: [...] }` 가 변수 이름만 다른 경우는 `grep "OR:"` 로 충분히 잡히지만, **`Prisma.sql` 원시 쿼리와 `in: []` / `notIn` / `hasSome` 같은 다른 빈 배열 연산자는 조사하지 않았다.** `in: []` 는 Prisma 가 "일치 없음"으로 처리한다고 알려져 있으나 이번에 확인하지 않았다.
- `apps/` 밖(예: `internal/`, `scripts/`)은 범위 밖.

## 5. 미검증 (Gaps)

- **테스트 미실행.** 커밋 메시지의 "vitest 7파일 93건 통과", "pnpm -r typecheck 16패키지 오류 0" 은 이번 검토에서 확인하지 않았다.
- AC-009 "40일 3건·30일 1분 1건 삭제, 4건 표시" 의 **행 집합과 개수 단언**은 테스트 본문을 읽지 않아 미확인 (테스트 이름만 확인).
- F1 의 DB 범위 에러 (PostgreSQL 기원전 4713년 한계) 는 추정이다. 실행하지 않았다.
- F2 의 "임의 500명" 동작은 `orderBy` 가 없다는 사실에서 추론했다. 실제 DB 가 어떤 500명을 고르는지는 미확인.
- 닉네임 기록 AC 의 "같은 규칙" 해석 (§1) 은 design.md D4 를 읽지 않았다.
- `auth-log/page.test.tsx`, `PurgeForm.tsx` 본문 미검토.

---

## 6. 요약

| 번호 | 심각도 | 위치 | 내용 |
|---|---|---|---|
| F1 | 중간 | `auth-log.ts:141`, `user.ts` nicknameLog.purge | `days` 상한 없음. 큰 값에서 Invalid Date / DB 범위 에러. 데이터 손실은 없음. |
| F2 | 중간 | `auth-log.ts:79-83` | 회원 검색 `take: 500` 에 정렬 없음. 넘으면 누락이 **조용히** 발생. 테스트 없음. |
| F3 | 낮음 | `auth-log/actions.ts:43` | `revalidatePath` 가 `try` 안에 있음. 삭제 성공을 실패로 보일 수 있음. |
| F5 | 낮음 | `auth-log.ts:35-36` | 시간창 읽기가 첫 사이트 고정. 멀티 사이트에서 어긋날 수 있음. |

- **AC-008**: 충족 (F2 는 넓은 검색에서만 드러남).
- **AC-009**: 충족 (닉네임 "같은 규칙" 해석 1건 사용자 확인 권장). F1 은 상한 추가 필요.
- **OR/AND 전수**: 빈 배열이 "조건 없음"으로 번지는 경로는 `auth-log.ts:68` 한 곳이고 이미 `id in []` 로 막혀 있다. 나머지 12건은 정상.
