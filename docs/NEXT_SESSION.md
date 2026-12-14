# 다음 세션 시작점 (paste-ready resume message)

> 다른 컴퓨터에서 이어서 작업할 때 이 문서 내용을 그대로 붙여넣으세요.
> 갱신: 2026-12-15 00:05 (002 M4 는 검증을 마치고 제출 직전, 랜딩 전 사용자 결정 1건 남음)
> 이전 갱신: 2026-12-13 (NeXT-Flow 전환, 002 M7 랜딩)

## 붙여넣을 메시지

```text
✂──── 여기부터 복사 ────✂

ultrathink. rhymix-ts — 레거시 parity: SPEC-LEGACY-PARITY-002 M4(카드 C-1) 제출 확인·리뷰·랜딩 → C-11 → C-14.
applied lessons: feedback-agent-test-claims-verify-by-rerun.md, feedback-review-word-instead-of-gamsa.md, feedback-public-repo-no-unfixed-vuln-details.md

전제 검증:
1) git fetch origin && git rev-list --count --left-right origin/main...main → 0 0
2) moai card show C-1 → active 또는 review (결정은 note 41·55, 실행 결과는 note 54)
3) git -C .claude/worktrees/lgp-002-m4 status --short → 빈 출력
4) docker start rhymix-ts-db rhymix-db rhymix-app → 5444 접속 가능

실행: leader-rhymix-ts 창에서 /moai leader → C-1 note 55 의 랜딩 보류 조건을 사용자에게 먼저 묻는다 → 제출돼 있으면 agent-2 리뷰(범위 86ca683 이후, 조건은 note 41 의 A·B) → PASS 와 사용자 결정이 모두 있으면 랜딩.

후속: C-1 랜딩 뒤 C-11(p0) 먼저, 이어서 C-14(랜딩 자동 검사), C-2·C-3·C-7·C-8·C-12. C-5 는 C-2·C-3 뒤.

✂──── 여기까지 복사 ────✂
```

카드 레저와 C-1 의 최신 커밋은 이 PC 의 WSL 에만 있다. 원격의 `WT-point-engine`(59d252e)은 옛 상태다.
다른 PC 에서는 C-1 이 `main` 에 들어간 뒤 이어서 한다.

## 이번 세션 결과 (2026-12-14)

리더 1 + 레인 3 구성 그대로. 이번 세션에 랜딩한 코드는 없다. `main` 은 `17b230d` 에 이 문서 커밋만 더해졌다.

| 카드 | 상태 | 내용 |
|---|---|---|
| C-1 | 제출 직전 | head `084373d` 에서 DB 테스트 31건 통과(건너뜀 0), 관련 테스트 151파일 1,624건 통과, typecheck 16패키지·lint 19/19 오류 0. 실행은 agent-1, 다른 세션의 재실행은 아직 없다 |
| C-14 | 새 카드 p1 | 랜딩 자동 검사에 typecheck 와 변경 범위 테스트 추가 |
| C-15 | 이 문서 | 세션 인계 |

- C-1 제출이 한 번 거절됐다. 브랜치가 흐름 전환 전에 갈라져 `.moai/project.yaml` 이 옛 내용이었다. `main` 의 파일을 그대로 가져와 다시 제출하기로 했다(note 55)
- agent-1 창은 00:01 에 그 파일을 가져오는 `git checkout` 의 승인 창에서 멈춰 있었다. 남아 있으면 사용자가 승인한다

### 사용자 결정 (2026-12-14)

- 이 코드로 운영 중인 사이트는 없다. C-1 을 먼저 랜딩하고 C-11 을 바로 이어서 한다
- 랜딩 검사에 typecheck 와 테스트를 둘 다 넣는다(C-14, C-1 랜딩 뒤)

### 남은 사용자 결정

- C-1 랜딩 방법 1건. 내용은 레저 note 55 에만 둔다. 답이 나오기 전에는 PASS 가 있어도 랜딩하지 않는다

### 이번 세션 메모

- 레저의 C-1 리뷰어는 지난 agent-2 세션 id 다. 제출 뒤 `moai card auditor-candidates C-1` 을 보고, 지금의 agent-2 세션이 아니면 `moai card assign` 으로 다시 지정한다
- `moai card wait --as leader` 는 `--timeout` 이 필요하고 PASS 에만 깨어난다. 레인 노트는 `moai card wait --card C-1 --timeout 4h` 로 따로 본다
- `moai worktree-remove-plan --integration-ref main <프로젝트>` 는 2분 넘게 걸리고, 확인한 항목은 모두 건너뛰기로 나왔다. 지운 것은 없다

## 이전 세션 결과 (2026-12-13)

리더 1 + 레인 3(agent-1·agent-2 sonnet, agent-glm glm-5.4)으로 진행. `main` = `2dd0d05`, 원격과 같음.

| 카드 | 결과 | 내용 |
|---|---|---|
| C-4 | 랜딩 `88a5f45` | 002 M7 회원 메뉴 토글 7종 |
| C-6 | `a6a5afa` | 작업 흐름을 NeXT-Flow 로 전환, 통합 브랜치 `main`, 랜딩마다 원격 푸시. 이번 한 번만 리뷰보다 먼저 병합했고 나중에 PASS |
| C-10 | 랜딩 `2dd0d05` | JSON-LD 출력 이스케이프 |
| C-1 | 진행 중 | 002 M4 포인트 엔진. 첫 리뷰 지적 6건은 닫힘, 두 번째 리뷰 지적 1건(A)은 커밋 `c996133`, 함께 고칠 1건(B)은 진행 중(note 45) |

### 사용자 결정 (2026-12-13)

- M5(C-2): 수동 조정은 반대 조정으로 되돌린다(`MANUAL_REVOKE` 없음). 지급·회수 행에는 대상 번호를 표시한다. 종류 이름은 한국어로 표시한다
- C-1 두 번째 FAIL: C-1 에서 2건만 더 고치고 랜딩. 리뷰어는 agent-2 유지
- `main` 잠금 훅 설치. `main` 은 `moai card land` 로만 움직인다

### 리더 결정 (레거시 동작 기준, 되돌릴 수 있음)

- 게시판·모듈 삭제 때 포인트를 회수하지 않는다. 이미지 축소본은 과금하지 않는다
- 이미지를 보기만 해서는 다운로드 포인트가 바뀌지 않게 한다(C-12)

### 남은 카드

| 카드 | 우선순위 | 내용 |
|---|---|---|
| C-11 | p0 | 읽기 API 의 권한 확인 보강. 세부 내용은 레저에만 둔다 |
| C-2 | p2 | M5 포인트 관리 화면 |
| C-3 | p2 | M6 로그인 시간창·세션 무효화·일괄 그룹 배정 |
| C-5 | p2 | M8 진입 경로·가드·AdminLog·회귀 |
| C-7 | p2 | 스팸 정리와 첨부 연쇄 삭제의 포인트 회수 |
| C-8 | p1 | 글 보기 화면의 추천·비추천·삭제 버튼과 댓글 기능 연결 |
| C-9 | p3 | comment 테스트 시간 초과 원인 |
| C-12 | p2 | 인라인 이미지와 다운로드 과금 |

### 이번 세션 메모

- 랜딩 검사는 `git diff --check` 하나뿐이라 테스트를 하나도 돌리지 않고 통과한다. 리뷰어가 직접 돌린 실행 건수를 확인한다.
  C-1 랜딩 뒤 자동 검사에 typecheck·테스트를 넣을지 사용자에게 묻는다
- `*.db.test.ts` 는 `RX_TEST_DATABASE_URL` 이 없으면 실패하지 않고 건너뛴다. 일회용 Postgres 를 지정하고 건너뜀 0 을 확인한다
- PC 가 절전에 들어가면 레인도 멈춘다(18:32~20:00 에 한 번)
- dev DB 에 C-1 확인용 테스트 데이터가 남아 있다. C-1 랜딩 전의 `main` 코드로 admin·member1 의 포인트 내역을 열면 오류가 날 수 있다(추정)
- agent-1 창의 `/moai update` 는 C-1 랜딩 뒤에 실행한다
- 끝난 카드의 worktree 정리가 남아 있다. `moai worktree-remove-plan` 으로 계획을 보고 사용자 확인 뒤 지운다

## 이전 세션 결과 (2026-12-12)

3세션 협업(moai · moai2 · moai3). 2026-12-13 부터는 리더 1 + 레인 2 구성(CLAUDE.local.md 참고).

| 커밋 | 내용 | moai 재실행 판정 |
|---|---|---|
| `117db70` | 002 M2 관리자 회원 상세·수정 화면 (결함 A~D 수정 포함) | vitest 18파일 175건, typecheck 16패키지 0 |
| `53c1a3f` | 002 M3 인증 로그 화면·기록 기간 삭제 | vitest 7파일 93건, typecheck 0 |
| `0c6475e` | M3 후속 — 삭제 일수 상한, 회원 검색 500명 상한 안내, 삭제 결과 표시 | vitest 7파일 103건, typecheck 0, eslint 0 |
| WIP `d827b63` | **M4 포인트 엔진 미완료** (브랜치 `WT-002-m4-wip`, main 병합 금지) | 판정 전 — 상태는 `lgp-002-m4.md` |

### 사용자 결정 (2026-12-12)

- M4: 포인트 원장 `Point` 의 `@@unique([sourceType, sourceId])` → `@@unique([sourceType, sourceId, memberId])`, 회수는 `*_REVOKE` 출처 종류로 새 행(지급 행 유지). 기록: `lgp-002-m4-decision.md`. design.md 반영은 sync 단계 manager-spec 몫

### M4 현황 (moai2 중간 기록 요약)

- AC-011~015 코드는 모두 작성, 완료 판정 가능한 AC 는 없음
- 마이그레이션 `20261212000000_spec_legacy_parity_002_m4_point_sources` **dev DB 미적용**, `prisma generate` 미실행. 미적용 DB 에서 새 출처 종류로 지급하면 DB 오류
- board `view-page.test.tsx` 1건 시간 초과, 관리자 화면 테스트 2파일 미실행, typecheck 는 마지막 편집 전 결과, 브라우저 미확인
- 승인한 담당 밖 변경: `packages/file`·`packages/board` 에 `@rhymix-ts/point` 의존(순환 없음 확인), 관리자 일괄 삭제 회수, 포인트 이름 표시 화면 2곳
- 회수 시점: 휴지통 이동 시. 알려진 한계 7건은 `lgp-002-m4.md` §알려진 한계

### 사전 준비·검토 (moai3, 전부 `.moai/reports/legacy-parity-002-collab/`)

- `lgp-002-m3-review.md`: AC-008·009 충족, F1~F3 → `0c6475e` 에서 수리. Prisma `OR: []` = 전체 일치 결함은 전 코드에서 M3 한 곳뿐(수리됨)
- `lgp-002-m4-prep2.md`·`lgp-002-m5-prep2.md`(§6 M4 결정 영향)·`lgp-002-m6m7-prep2.md`·`lgp-002-m8-prep2.md`
- M6·M7: 로그인·기능 탭 저장이 M1 신규 키를 zod 기본값으로 덮어쓰는 결함이 아직 재현됨(`settings.ts:86-121`). 재현 테스트 R1~R4 제안
- M8: 회원 관리 서버 액션 전부 관리자 가드 경유(가드 없는 직접 쓰기 0건). 관리자 API 라우트 2개는 AdminLog 없음
- SPEC 문서 정정 후보(sync 단계 manager-spec): AC-017 시나리오 2 가 5분/10분을 구분 못 함, AC-017 grep 이 auth-log.ts:47 을 잡음

### 이번 세션 메모

- dev DB `login_attempts` 의 30일 넘은 기록 약 47건이 M3 브라우저 검증 중 삭제됨(되돌리지 않음). 삭제 동작은 시드 데이터로만
- `.git/index.lock`: statusline 의 `git status` 가 죽으며 남긴 lock 은 사라지지 않는다 — "사라질 때까지 대기" 루프 금지, 같은 Bash 호출 안에서 rm → commit
- Docker Desktop 기동 직후 WSL 에서 `docker` 가 "WSL integration" 오류를 낼 수 있음 — 다시 실행하면 됨
- 003 SPEC(사용자 결정 3차 반영 + 감사 3회차)은 이번 세션에서 손대지 않음 — 아래 11-29 기록 그대로 남아 있음

## 이전 세션 결과 (2026-11-29 오후~저녁)

3세션 협업(moai · moai2 · moai3). 세션 이름이 자동으로 바뀌어 이름 주소가 깨졌다 — 시작하면 각 창에서 `/rename moai`·`/rename moai2`·`/rename moai3`.

| 항목 | 결과 |
|---|---|
| 002 M1 데이터 모델 | `b1ca8a0` 커밋·푸시. moai 재실행: 범위 vitest 11파일 170건, 워크스페이스 typecheck 16패키지 오류 0, dev DB 마이그레이션 확인. moai2 가 놓친 `packages/document` 픽스처 오류 2건은 moai 가 고쳐 같은 커밋에 |
| 002 M2 회원 상세·수정 | **미커밋 WIP**(브랜치 `WT-002-m2-wip`). moai2 자체 기록: 브라우저 14항목 통과, 결함 수정 테스트 5파일 104건 통과 — moai 재검증 전. moai3 검토로 중요 결함 A(관리자 비밀번호 변경이 비밀번호 정책 미적용)·B(시간대 출처 이원화 — 읽기 순서 SiteSetting → Site.timeZone → Asia/Seoul 로 결정)·C(제한 회원 로그인 응답 시간차)·D(`admin.user.get` 이 User 전체 행 반환) 수정 지시 |
| 002 M3~M8 사전 조사 | moai3 완료. 중요 사실: 로그인·기능 탭 저장이 M1 신규 키를 기본값으로 덮어씀(M6·M7 에서 해소), 게시판별 포인트 쓰기 경로 없음, `onVoteCast` 호출처 0 |
| 003 콘텐츠 SPEC | v0.1.1 → 감사 1회차 FAIL 0.79 → v0.2.0 감사 2회차 PASS 0.89(결정 대기 전부 제외 조건) → 사용자 결정 반영 v0.3.0(미감사, 미커밋 → 이번 정리 커밋). 000 v0.3.0 개정(006 화면 9개 → 003). 남은 일: README 3차 결정 반영 후 3회차 감사 |
| 사용자 결정 | README §사용자 결정 2026-11-29 1차·2차·3차, moai 기본값 결정 1차·2차 |

감사 보고서(`.moai/reports/plan-audit/`)는 git 제외 — 이 PC 에만 있다.

## 이전 세션 결과 (2026-11-28 ~ 29)

3세션 협업(moai 총괄 · moai2 구현 · moai3 보조)으로 진행. 사용자 결정이 필요할 때는 AskUserQuestion 직전에 알림(PushNotification)을 보낸다(사용자 요청, 메모리 기록).

### 갭 분석 (계획서 `.moai/reports/legacy-parity-gap-plan-2026-11-28.md`)

| 단계 | 결과 | 커밋 |
|---|---|---|
| 점검 | 기존 계획(SPEC-LEGACY-PARITY-000 v0.1.0) 완결도 낮음 — 발견 F1~F7 | `66d2686` |
| 0 근거 재정비 | 레거시 2.1.41 컨테이너 직접 실행. 관리자 지도 162화면 재크롤 + 선언 133개 전부 근거(`legacy-admin-map/coverage.md`), 방문자 지도 76개(`legacy-front-map/`). 표본 글·댓글은 덤프로 복원 | `66d2686` |
| 1 규약 개정 | 000 v0.2.0 — 영역 001~010 재편(GNB 위치가 아니라 소속 모듈 기준), REQ-LGP-009 시드 규칙, tier M | `736e83c` |
| 2~4 판정 | 210행: 대응 97 / 격차 91 / 의도적 제외 22(사용자 결정 반영). `.moai/reports/legacy-parity-verdicts/` (README 에 결정 목록) | `b6a847b`, `e23712d` |
| 002 SPEC | 회원 영역 tier L, REQ 23개, plan-auditor 0.76 → 0.89 → **PASS 0.93**. 구현 승인 받음 | `419af07` |

### 사용자 결정 (README § 사용자 결정)

- 레거시 폐기·결함 화면 11 + 에디터 계열 8 → 제외. 레이아웃·컬러셋·모바일 스킨 체계 → 제외(반응형 한 벌)
- SMS·푸시, 메일 수신 거부, 쉬운 설치, 우편번호 → 범위 포함(격차). 레거시 데이터 이전·화면 문구 다국어·옛 URL 호환 → 010 범위
- 002: 게시판 포인트 0 → 사이트 기본값(NULL), 기능 토글 설정은 002·동작은 008, 스크랩·저장함·내 글·내 댓글 포함, 제한 회원 로그인은 같은 실패 응답 유지
- 구현은 main 에 마일스톤별 커밋(PR 없음)

### 결함 수리 (전부 재현 테스트 → 수정 → moai 재실행 판정)

| 커밋 | 내용 |
|---|---|
| `9c74cde` | **보안**: 첨부 다운로드(`/api/files/[id]`, `by-key`)에 권한 검사가 없던 결함 — 글 보기와 같은 규칙(`packages/board/src/document-access.ts`) / 관리자 포인트 API 2개(`/admin/api/points/*`)에 관리자 가드가 없던 결함 |
| `2f30dc7` | 약관 저장·삭제, 보안 화면 CAPTCHA 저장이 `console.log('[Mock]')` 만 하던 목업 → 실제 저장 |
| `14d04b2` | 관리자가 저장한 최대 로그인 실패 횟수가 로그인 제한에 반영되지 않던 결함 |

### 남은 것

- **003 SPEC**: manager-spec 이 연구를 마치고 문서 작성 중 세션 정리로 중단 — `SPEC-LEGACY-PARITY-003/spec.md` 만 있고 미검증·미커밋. 이어 쓰거나 새로 작성
- **moai2**: CONTENT-PARITY-001 미확인 AC 7건 런타임 실측 중이었음(결과 파일 위 전제 4번). 002 M1 은 보류 지시함
- 사소한 감사 지적 D3-1(AC-023 정규식), D3-2(AC-017 grep) 는 002 run M1·M8 에서 처리
- CONTENT-PARITY-001 기록 오류: progress.md:96 ac_pass_count 11(실제 9), progress.md:88 `[staged]` = `baf71b3` — 003 sync 때 정정
- 판정 중 확인된 사실: 레거시 2.1.41 은 MySQL 단일(6월 보고서의 "PostgreSQL 지원" 기록은 틀림), next-intl 은 의존성만 있고 미사용, 비회원 글 비밀번호 검증 경로 없음
- 작업 방법 메모: vitest 위치 인자는 이 버전에서 부분 문자열 일치 — `\[id\]`·`.*` 가 든 경로는 조용히 0파일. 실행 파일 수를 셀 것. 문서만 바꾼 커밋도 pre-commit 이 `moai gate`(lint+test)를 돌려 수 분 걸림. `.moai/reports/plan-audit/` 는 git 제외라 커밋 경로에 넣으면 커밋 전체가 거부됨

## 이번 세션 결과 (2026-11-24)

- **D-7 관리자 서버 액션 가드 완료** — `3f83a44` 를 origin/main 에 fast-forward 푸시.
  - 11-23 에 moai2 가 실패 테스트 4파일의 mock 을 고쳤고(프로덕션 코드 무수정, 단언 무변경), 워크트리에서 한 커밋으로 정리됨
  - 재검증(워크트리 `3f83a44`): `vitest run apps/web/app/admin apps/web/lib apps/web/server/api` → 112파일 864건 통과 exit 0,
    `tsc --noEmit -p apps/web/tsconfig.json` → exit 0, `error TS` 0건. 로그: 메인 체크아웃 `.moai/state/verify/d7-merge/`
  - admin 아래 `'use server'` 파일 중 가드 패턴이 없는 파일 0개 (grep)
- **index.lock 재발** — 이 PC main 체크아웃에서 `rm` 후 몇 분 안에 다시 생김(빈 파일, 쓰기 계열 git 프로세스 없음).
  `rm` 과 git 명령을 같은 Bash 호출 안에서 재시도하는 루프로 통과(`feedback-stale-git-index-lock.md`). 원격 푸시는 워크트리에서 해도 됨
- 원격 `origin/WT-admin-guard-wip` 는 옛 WIP `e5a54f5` 그대로 — main 에 이미 반영됐으므로 삭제 대상
- 워크트리 `/mnt/d/project/rhymix-ts-wt-admin-guard`, `/mnt/d/project/rhymix-ts-baseline` 정리 대상
- 브라우저 실측은 하지 않음(관리자 IP 제한·2FA 상태에서 Server Action 거부 화면)

## 이번 세션 결과 (2026-11-22)

3세션 협업 구성(moai=opus 총괄, moai2=sonnet 구현, moai3=haiku 보조)으로 진행했다.
구성 규칙은 각 컴퓨터의 `CLAUDE.local.md`(커밋 안 함). `start-moai-cg.ps1 -Session <이름> -Model <모델>`.

### 지난 회차 미검증분 마감 (`c660c23` 린트 정리)

- apps/web vitest 전체: 157파일 1,112 통과 / 5 skip, exit 0 (`--testTimeout=300000`, 39분)
- 브라우저: 관리자 모듈·`<Link>` 변경 4화면·`/signup` 약관·`/notifications`·그룹 하이드레이션 정상,
  그룹 추가 화면 "← 목록으로" 링크 정상. 알림 데이터가 있을 때의 목록은 미확인

### 레거시 Rhymix 2.1.33 → 2.1.41 보안 대조

`/mnt/d/project/rhymix` 를 pull(커밋 253, `4e8c55108`→`08dda97d6`). RVE-2026-19~47 의 28건을
rhymix-ts 와 대조 → 결함 3, 확인 필요 4, 해당 없음 12, 안전 8.
보고서: `.moai/reports/legacy-2.1.41-security-audit-2026-11-22.md` (`9da9003`)

### 수리 (전부 main 에 푸시, 재현 테스트 → 수정 → 통과, 총괄이 재실행으로 확인)

| 커밋 | 내용 | 실측 |
|---|---|---|
| `b21130d` | 로그인·2FA `callbackUrl` 오픈 리다이렉트 차단(`lib/auth/safe-redirect.ts`) | 브라우저: 외부 주소 3종 → `/`, `/free` 정상 |
| `61a794c` | `content.document.get/list` 열람 권한 + 비밀번호 해시·메일·IP 응답 제외 | curl: 없는 글 404, 비로그인 TEMP 빈 목록 |
| `dd4e66e` | 페이지 본문 `rx-widget` 원본 토큰 복원 중단(저장형 XSS) | 단위 테스트만 |
| `b397b1a` | 권한 미설정 게시판의 list·view 기본값을 전체 허용(레거시 default="guest") | — |
| `4a93f65` | 상세·수정 화면: 삭제 글·남의 TEMP·다른 게시판 글 404, view 권한 검사 | curl: `/notice/2` 404, `/free/2` 200 |
| `fdf524c` | 상세 이전글·다음글을 `Board.id` 로 조회(인스턴스 id 를 넘기던 결함) | 단위 테스트만(dev DB 는 두 id 가 같음) |
| `3f88ab5` | `content.document.adjacent` 에 list 권한·기준 글 상태 검사 | 단위 테스트만 |

부수 영향: `b397b1a` 로 권한 미설정 게시판의 RSS 피드가 공개로 바뀜(레거시와 동일, 실측 안 함).

## D-7 관리자 서버 액션 가드 — 완료 (2026-11-24, `3f83a44`)

tRPC `protectedAdminProcedure` 의 판정(관리자 → IP 제한·사이트 잠금 → 2FA)을 `apps/web/server/api/admin-guard.ts` 로 추출하고,
Server Action 은 `apps/web/lib/auth/admin-guard.ts` 의 `assertAdminServerAction` / `adminServerActionCheck` 로 같은 판정을 받는다.
가드가 없던 게시판 인라인 액션 6개 + 테마 2개에 추가, 기존 33개는 실패 계약 유지한 채 교체.

## 보고서 §2 남은 확인 항목

- 로그아웃 출처 검사 없음(`apps/web/app/auth/signout/route.ts`) — `SameSite=Lax` 라 외부 사이트 공격은 막힘
- 상담 게시판 `Board.consultation` — 값은 있으나 미구현
- 무살균 innerHTML 2곳 — `packages/board/src/actions/comment-update.ts:90`+`CommentItem.tsx:108`,
  `apps/web/lib/widgets/renderer.tsx:57` (현재 호출자 없음)
- 회원 다중 그룹은 첫 그룹으로만 권한 판정(기존 규칙, 미변경)


## 검증 방법론 메모 (계속 유효 + 이번 추가분)

- **자리표시자 주석의 "없다" 를 믿지 말 것.** 이력 페이지는 없는 이름
  (`listDocumentHistory`)을 찾고 있었고, 실제 함수는 다른 이름으로 이미 있었다.
  "미구현" 주석을 보면 도메인 패키지에서 **기능**으로 먼저 grep 할 것
- **링크를 만드는 코드도 검증 대상이다.** 첫 화면만 보면 결함 1번은 안 보인다.
  검색·필터 화면은 **거기서 나가는 링크를 한 번 따라가 봐야** 한다
- **커버리지 100% 도 죽은 코드일 수 있다.** `packages/file/src/server` 가 정확히
  그랬다. 테스트가 앱 전용 alias(`@/lib/...`)를 mock 하면, 패키지에서는 성립할 수
  없는 배선도 100% 로 찍힌다. 판단 기준은 커버리지 수치가 아니라 **도달 가능성**
  (호출자 / `exports` 서브패스 / tsconfig 포함 여부)이다
- **일괄 치환은 "같은 문자열의 몇 번째"를 반드시 지정할 것.** 린트 정리 중
  `const result = await voteComment(` 를 문자열로 바꿨더니 지적받은 141행이 아니라
  **앞쪽의 정상 동작하던 39행**이 바뀌었다. 4개 파일에서 같은 사고가 났고
  되돌린 뒤 줄 번호를 직접 지정해 다시 했다. 린터 출력의 line 을 쓸 것
- **E2E 도구의 strict mode 위반은 제품 결함 신호일 수 있다.** `locator('main')`
  이 2개를 잡은 것이 곧 중첩 랜드마크 결함이었다
- (이전 세션분) "테스트 0%" 는 대상이 없다는 뜻일 수도 있다 / `as any` 는 결함을
  숨긴다 / 회귀 테스트는 결함 상태로 되돌려 실패를 확인할 것 / mock 이 손수 넣은
  필드는 증거가 아니다 / Playwright `hasText` 는 select 옵션까지 매칭한다 /
  호출자 수를 세고 시작 / `networkidle` 은 HMR 때문에 안정되지 않는다 /
  `button[type=submit]` 은 헤더의 로그아웃을 먼저 잡는다

## 로그인 자격증명 (로컬 dev DB)

`admin` / `Admin1234!` · `member1` / `Member1234!` (일반회원)

## 현재 DB 상태

- 게시판 2개: `notice`(id=2) / `free`(id=3), 문서 3건, 태그 0건, 수정이력 0건
- `boards.updateLog` 는 둘 다 false — **이력이 쌓이지 않는 설정**이다.
  이력 화면을 다시 볼 일이 있으면 free 게시판만 켜고 확인 후 되돌릴 것
- 회원 그룹 1개(`일반회원`, isDefault). 이 DB 는 설치 마법사가 아니라 e2e 시드로
  만들어져 그룹·메뉴가 비어 있다. 설치 시드
  (`packages/db/src/install/seed.ts:181`)는 정상이므로 코드 결함이 아니다

## 후보 작업 (전부 선택적)

- **보고서 §2 무살균 innerHTML 2곳** (기본 권장) — 위 절 참고
- **레거시 2.1.41 기능 변경 대조** — 회원 인증 로그 통합(`member_auth_log`), 계정 찾기 보안 옵션,
  세션 ID 갱신 옵션, 문서·댓글 관리에서 차단, 존재하지 않는 페이지·분류 404 등. 목록만 있음
- **글쓰기·댓글 기본 권한** — ts 는 회원만, 레거시는 비회원 허용. 의도 확인 필요
- **FTS 한국어 형태소** — config 가 'simple' 이라 "첫 공지입니다" 가 '공지' 로
  검색되지 않는다(토큰이 '공지입니다'). pg_bigm 또는 n-gram 검토
- **주 DB 재시드** — 설치 마법사를 실제로 태워 그룹/메뉴가 있는 상태로 만들기
- **비회원 비밀글** — `packages/document/src/secret.ts` 의 비밀번호/해제토큰 4함수는
  구현·테스트가 있으나 호출자 0곳
- **레이아웃 extraVars 경고** — `/`·`/notifications` 에서 `extraVars 파싱 실패 … received null`


## 린트 현황

`eslint.config.mjs`(루트) 가 `packages/*` + `themes/*` 를 담당하고, apps/web 은
기존 `apps/web/eslint.config.mjs`(eslint-config-next)를 그대로 쓴다. 각 패키지의
`lint` 스크립트는 `eslint --config ../../eslint.config.mjs src` 다 — ESLint 9 는
cwd 위로 설정을 찾아 올라가지 않으므로 경로를 명시해야 한다.

심각도 방침: **error** 는 고치면 코드가 줄거나 위험이 사라지는 것,
**warn** 은 한 번에 못 없애는 기존 부채.

| 대상 | error | warning |
|---|---|---|
| `packages/*` + `themes/*` | **0** | 363 |
| `apps/web` | **0** | 263 |

`pnpm lint` 는 이제 19/19 성공한다.

### 켜면서 끈 규칙과 이유

- `no-undef`, `no-redeclare`: TS 가 이미 담당. 특히 `const X = {...} as const` +
  `type X = ...` 는 이 저장소가 열거형에 쓰는 정상 관용구라 TS 인지 버전까지 껐다
- `no-explicit-any`: 308건이라 warn. 테스트에서 끄지 **않았다** — 저장소가 이미
  줄 단위 `eslint-disable-next-line` 으로 표시해 온 관례가 있어서, 끄면 그 주석
  245개가 전부 "미사용 disable" 이 된다

### 남긴 부채

- `getSiteSetting` / `setSiteSetting` 의 `any`: `Prisma.JsonValue` 로 좁히면
  호출부 3곳에서 실제 타입 불일치가 드러난다(`null` 이 `boolean` 자리 등).
  값진 신호이므로 그 정리는 별도 작업으로 남겼다
- `set-state-in-effect` 6건: 서버 데이터를 로컬 상태로 복사하거나 연쇄 초기화하는
  자리라 파생값으로 만들 수 없어 사유를 적어 disable 했다

## 커버리지 현황 메모

`vitest.config.ts` 의 `coverage.include` 는 이제 11개 항목 14,022행이고
`apps/web/server/api` 가 10,172행(73%)으로 지배적이다. 임계값 85% 는 CI 에서
강제되지 않는다 — `package.json` 의 수동 `test:coverage` 뿐이고 워크플로에
coverage 실행이 없다. `packages/file` 은 이번 정리로 include 에서 완전히
빠졌으므로, 그 패키지의 커버리지를 다시 재고 싶으면 include 항목을 새로
추가해야 한다(`attachment.ts` / `storage/**` / `admin.ts` 등).

## 환경 함정 (계속 유효 + 이번 추가분)

- **Docker CLI 가 `command not found` 면 Docker Desktop 이 꺼진 것이다.**
  `/usr/bin/docker` 는 `/mnt/wsl/docker-desktop/...` 로 가는 심볼릭 링크라
  Desktop 이 꺼지면 깨진 링크가 된다. 기동:
  `nohup "/mnt/c/Program Files/Docker/Docker/Docker Desktop.exe" >/dev/null 2>&1 &`
  기동 후에도 PATH 에 안 잡히면 `/mnt/wsl/docker-desktop/cli-tools/usr/bin/docker`
  를 직접 지목. 그 다음 `docker start rhymix-ts-db`
- **dev 서버는 `./node_modules/.bin/next` 를 셸로 실행할 것.** `node` 로 실행하면
  그 파일이 셸 스크립트라 `SyntaxError` 가 난다. 경로도 `apps/web/node_modules`
  아래지 저장소 루트가 아니다
- **vitest 는 저장소 루트에서 실행할 것.** include 패턴이 루트 기준이라
  `apps/web` 안에서 돌리면 "No test files found" 가 난다
- **`/mnt/d` 는 inotify 미작동 → 코드 수정 후 dev 서버 재기동 필수.**
  `.next/dev/lock` 먼저 제거. 콜드 컴파일 ~220초. 라우트별 첫 컴파일도
  120초를 넘길 수 있으니 Playwright 전에 curl 로 워밍할 것
- **`.git/index.lock` 충돌이 잦다.** `moai statusline` 이 매 렌더마다 git 을 돌린다.
  `for i in 1 2 3; do rm -f .git/index.lock; git add ... && git commit ... && break; done`
- **`pgrep -f "next[ ]dev"` 도 자기 자신을 잡는다**(exit 144). PID 를
  `ps -eo pid,cmd | grep -F "next/dist/bin/next"` 로 뽑아 `kill <pid>`
- **`npx` 가 Windows 바이너리로 잡힌다.** 매 Bash 앞에
  `export PATH="/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"`, 도구는
  `node_modules/.bin/<tool>` 직접 지목
- **DB 테이블은 snake_case, 컬럼은 camelCase 다** (`documents` / `"boardId"`).
  psql 에서 컬럼은 큰따옴표로 감쌀 것
- **DB 접속**: `docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts`
  (`postgres` 롤은 없다)
- **foreground `sleep` 은 막혀 있다.** 대기는 `curl --retry N --retry-delay S
  --retry-connrefused` 로 대체
- **vitest `--reporter=line` 은 이 설정에서 안 먹는다.** `--reporter=verbose` 또는 `dot`
- **vitest 위치 인자는 글롭이 아니라 경로 정규식이다.** 괄호가 든 경로는
  이스케이프가 꼬이므로 `'history/page'` 같은 단순 부분문자열을 쓸 것
- **`moai gate` pre-commit 은 전체 vitest 스위트를 돌린다.** 범위에 맞는 검증을 직접 하고
  `SKIP_MOAI_PRECOMMIT=1` + 사유를 커밋 본문에 남기는 게 이 저장소의 규약이다
- **커밋은 명시 pathspec 으로만.** 미커밋 400+ 하네스 템플릿 상주 — `git add -A` 금지
- **docker**: rhymix-app(8080)/rhymix-db(3307)/rhymix-ts-db(5444)

- **`.git/index.lock` 이 몇 초 만에 다시 남는다.** 3세션 상태표시줄의 `git status` 가 부하로
  느려졌다가 시간 초과로 죽으며 잠금을 남긴다. 잠금 파일의 생성 시각이 지금 떠 있는 git 프로세스보다
  오래됐으면 지우고 **같은 명령 안에서** 바로 add·commit 할 것
