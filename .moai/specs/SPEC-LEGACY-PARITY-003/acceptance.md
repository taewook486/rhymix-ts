# SPEC-LEGACY-PARITY-003 — acceptance

> 요구사항 1건당 수용 기준 1건(AC-CONT-001~025). REQ-CONT-016 은 흡수한 `SPEC-CONTENT-PARITY-001` 기준 7건을 하위 기준
> AC-CONT-016a~e 5건으로 나눈다(같은 화면 기준끼리 합침). 각 기준은 Given-When-Then 과 검증 수단을 가진다.
> 테스트 파일 경로는 추가할 파일의 권고 위치다. 실제 위치는 run-phase 가 정하되 같은 검증을 해야 한다.
> 각 기준의 "작성 시점 기준선"은 2026-11-29 에 실제로 실행한 결과다(v0.1.1 은 HEAD `6b929c2`, v0.2.0·v0.3.0 에서 바꾼
> 기준은 HEAD `b1ca8a0`). 이 기준선이 기대값과 다르다는 것이 "지금은 실패한다"는 증거다.

## 수용 기준 수와 Tier 상한

- 주 기준 25건(REQ 1:1) + 흡수 하위 기준 5건(016a~e) = 실효 29건. Tier L 상한 25 를 4건 넘는다.
- 합친 것: v0.1.1 의 016a(복원)+016b(영구 삭제·비우기) → 016a, 016f(파일 검색)+016g(파일 일괄 삭제) → 016e, 016h(영구 삭제
  감사 대상) → AC-CONT-025 의 한 사례. 모두 같은 화면이나 같은 검증 대상이라 합쳐도 판정이 흐려지지 않는다.
- 더 합치지 않은 이유: 남은 016a~e 는 각각 흡수 원문 기준(AC-CPAR-004·005 / 007 / 008 / 010 / 011·012)에 대응하고,
  REQ-LGP-006 의 superseded 전환 때 흡수 원문 기준별 판정을 추적해야 한다. 주 기준끼리 합치면 REQ 1:1 추적이 깨진다.
- 영역을 나누지 않은 이유: 나누려면 `SPEC-LEGACY-PARITY-000` 을 다시 개정해야 하고(REQ-LGP-001 이 영역 SPEC 을 10개로
  묶고 v0.3.0 이 이 영역을 45 act 로 정함), 흡수 기준 추적이 두 SPEC 으로 갈라진다. 분할 비용이 초과 4건보다 크다고 판단했다.
- v0.3.0 에서 범위에 든 항목(게시판 기능 필드, 삭제 확인 글 수, 문서 아이콘, 캡차 대상 3종)은 새 기준을 만들지 않았다.
  각각 넓힌 요구의 기존 기준 안에 사례와 검증 수단을 더했다 — AC-CONT-001(저장·mid 변경), AC-CONT-002(목록 항목과 쓰기·
  수정·삭제 규칙), AC-CONT-003(삭제 확인 글 수), AC-CONT-010(아이콘), AC-CONT-020(캡차 대상). 실효 수는 29건 그대로다.

## 공통 검증 절차

### 프로덕션 모드 서버 (브라우저 절차가 있는 모든 기준)

2026-11-29 런타임 실측에서 `/mnt/d` 위 개발 서버(`next dev --turbopack`)는 클라이언트 컴포넌트가 하이드레이션되지
않았다(`research.md` §6). 그래서 브라우저 절차는 아래 프로덕션 모드 서버에서만 수행하고, 개발 서버로 얻은 결과는
증거로 쓰지 않는다.

```bash
pnpm --filter @rhymix-ts/web build
pnpm --filter @rhymix-ts/web start        # http://localhost:3000
```

1. 하이드레이션 확인(각 세션 첫 단계): 관리자로 로그인한 뒤 `/free/write` 에서 브라우저 콘솔
   `!!document.querySelector('.ProseMirror')` 가 `true` 여야 한다. `false` 면 그 세션의 브라우저 결과는 모두 무효이며
   progress.md 에 막힘으로 기록한다.
2. 관리자 계정 `admin` / `Admin1234!`. 일반 회원 `member1` / `Member1234!`.
3. 각 브라우저 절차의 결과는 progress.md §E.2 에 "무엇을 눌러 무엇을 봤는지"와 아래 SQL 출력으로 남긴다.

### DB 확인

```bash
docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts -Atc "<SQL>"
```

게시판은 id 가 아니라 mid 로 찾는다: `select b.* from boards b join module_instances m on m.id = b."moduleInstanceId" where m.mid = 'free'`.
감사 기록은 시간창이 아니라 **절차 직전의 최대 id** 로 거른다: 절차 전 `select coalesce(max(id),0) from admin_logs` 값을 `<L>` 로
적어 두고, 절차 뒤 `... where id > <L>` 로 센다(작성 시점 개발 DB 의 최대 id 17).

### 테스트

vitest 는 저장소 루트에서 경로를 지정해 실행한다(예: `pnpm vitest run packages/document/src`).

### grep 규칙

"grep 기대값"은 테스트 파일(`*.test.ts(x)`)과 `node_modules` 를 뺀 결과 줄 수다. 주석·정의만 맞는 줄로 기대값을
채우지 않도록 패턴은 호출 형태(`이름(`)나 화면 필드 형태(`name="…"`)를 쓴다. grep 은 **보조 지표**이고, 판정은 같은 기준의
테스트·SQL·브라우저 결과가 한다. grep 기대값만 맞고 테스트가 없으면 그 기준은 FAIL 이다.

---

## AC-CONT-001 — 게시판·페이지 기본 설정 저장 (REQ-CONT-001)

- Given 게시판 `free` 와 페이지 인스턴스 1개가 있고 관리자로 로그인한 상태
- When 관리자가 `free` 의 설정 화면에서 REQ-CONT-001 의 게시판 필드 전부(브라우저 제목 … 최고 관리자 글 보호, mid 제외)를
  기본값과 다른 값으로 바꿔 저장하고 — 목록 항목은 번호·제목·댓글 수 3개를 그 순서로, 익명 이름은 `익명_$DOCNUM:4`,
  인라인 데이터 URL 상한 32KB, 댓글 자리 남김 `only_comment`, 일수 보호 글 30일·댓글 7일 —, 페이지 설정 화면에서
  robots·메타 키워드·메타 설명·모듈 분류·캐시 주기를 바꿔 저장한 뒤 두 화면을 새로고침하면
- Then 모든 필드가 저장한 값 그대로 보이고(목록 항목은 순서까지), 같은 값이 DB 행에 있다
- And 한 필드라도 검증에 실패하면(예: 목록 수 0, 인라인 데이터 URL 상한 -1) 저장이 거부되고 다른 필드도 바뀌지 않는다
- When (mid 변경) 메뉴 항목 하나가 `/free` 를 가리키는 상태에서 `free` 의 mid 를 `notice` 로 바꿔 저장하면
- Then 이미 쓰는 mid 라 거부되고 어떤 설정도 바뀌지 않는다. `fr ee` 처럼 형식이 틀린 mid 도 같다
- When mid 를 `free-new` 로 바꿔 저장하면
- Then `/free-new` 가 그 게시판 목록을 보이고, 그 메뉴 항목의 주소가 `/free-new` 로 바뀌어 있으며, 감사 행은 1건(`board:<id>`)이다
- 검증:
  1. 추가할 테스트 `apps/web/server/api/routers/admin/board-settings.test.ts`: 전체 필드 저장 → 재조회 deep-equal,
     잘못된 값 1개 섞은 저장 → 거부 + DB 불변, mid 중복·형식 거부(DB 불변), mid 변경 후 `module_instances.mid` 와 해당
     `menu_items.url` 갱신, 감사 행 1건. 작성 시점에는 `admin.module.update` 입력에 mid 가 없고(`research.md` §1 #3) 메뉴 항목
     갱신 코드가 없다(`git grep -nE "menuItem\.updateMany" HEAD -- apps/web/server/api/routers/admin/module.ts` 0건)
  2. grep(보조) `grep -rlE 'name="(listCount|searchListCount|orderType|robotsTag|metaKeywords|headerText|mid|anonymousName|inlineDataUrlLimit|commentDeleteMessage)"' apps/web/app/admin`
     기대 1 이상. 작성 시점 기준선 0. 새 필드 이름의 코드 전체 grep
     `git grep -nE "anonymousName|commentDeleteMessage|updateOrderOnComment|inlineDataUrlLimit|filterSpecialchars|protectAdminContent|protectDocumentRegdate|protectCommentRegdate|listColumns" HEAD -- apps packages`
     작성 시점 0건
  3. 프로덕션 모드 브라우저 절차 후 SQL
     `select b."listCount", b."orderTarget" from boards b join module_instances m on m.id = b."moduleInstanceId" where m.mid = 'free'`
     가 화면에서 넣은 값과 같다(작성 시점 `20|list_order`)

## AC-CONT-002 — 방문자 화면에 설정 적용 (REQ-CONT-002)

- Given `free` 에 공지 1건과 일반 글 3건(등록 시각이 서로 다름)이 있다
- When (a) 정렬 대상 등록순·방향 오름차순으로 저장하고 방문자가 정렬 선택 없이 `/free` 를 열면
- Then 가장 오래된 글이 맨 위다
- When (b) 공지 제외를 켜고 열면 Then 공지는 위 공지 영역에만 보이고 일반 목록에는 없다
- When (c) 공지 제외를 끄고 열면 Then 공지가 공지 영역과 일반 목록 양쪽에 보인다
- When (d) 검색 결과 목록 수를 2 로 두고 검색하면 Then 검색 결과 한 페이지가 2건이다
- When (e) 머리·꼬리 텍스트를 저장하면 Then 목록 위·아래에 그 텍스트가 보이고, 저장한 `<script>` 는 제거되어 있다
- When (f) `free` 에 robots `all`·메타 키워드·메타 설명을 저장하고, 페이지 인스턴스에 robots `noindex` 를 저장하면
- Then `free` 의 `<head>` 에 `<meta name="robots" content="index, follow">` 와 저장한 키워드·설명 메타가 있고, 페이지의
  메타데이터 robots 는 색인 금지다
- And (g) robots 를 저장하지 않은 게시판은 지금처럼 전역값(`noindex, nofollow`)을 낸다
- And (h) 마이그레이션 전 `exceptNotice = false` 였던 게시판은 마이그레이션 뒤 목록 화면(공지 위치)이 마이그레이션 전과 같다
- When (i) 목록 항목을 번호·제목·댓글 수 3개로 저장하고 `/free` 를 열면 Then 목록 표의 머리가 그 3개를 그 순서로 보이고,
  저장값을 지우면 지금 6열(번호·제목·작성자·작성일·조회수·추천수)로 돌아간다

**쓰기·수정·삭제 규칙** (사례마다 대상 글·댓글을 새로 만들고 관리자 `admin`, 게시판 관리자로 지정한 `member1`(REQ-CONT-004),
관리자도 게시판 관리자도 아닌 일반 회원 `member2` 를 쓴다. `member2` 는 run-phase 가 시드로 만든다)

- When (j) 상담 모드를 켜면 Then `member2` 는 목록에서 자기 글과 공지만 보고, 다른 회원 글을 열면 거부되며, 비로그인
  방문자는 목록·보기·쓰기가 거부된다. `member1` 은 모든 글을 본다
- When (k) 익명 모드를 켜고 익명 이름 `익명_$DOCNUM:4` 로 `member2` 가 글 1건과 그 글에 댓글 1건을 쓰면 Then 글·댓글의 작성자
  표시가 `익명_` 뒤 숫자 4자리이고, 같은 글 안의 같은 회원은 같은 이름이며, 방문자 응답 어디에도 `member2` 의 닉네임·아이디가
  없다. 관리자 면제를 켜고 `member1` 이 쓰면 원래 닉네임으로 보인다
- When (l) 특수 문자 정리가 켜진 상태(미저장 기본값)에서 제목에 U+202E 와 U+3164 를 넣고, 내용에 결합 문자 5개가 이어진
  글자를 넣어 쓰면 Then 저장된 제목에 두 문자가 없고 결합 문자 연속은 3개다. 끄고 같은 입력을 쓰면 그대로 저장된다
- When (m) 인라인 데이터 URL 상한 1KB 를 저장하고 `<img src="data:image/png;base64,…">`(2KB) 를 담은 글을 `admin` 이 쓰면
  Then 거부된다(관리자에게도 적용). 상한을 지우면(미저장) 같은 글이 저장된다
- When (n) 글 길이 제한 1KB 를 저장하고 `member2` 가 2KB 내용을 쓰면 Then 거부되고, `member1` 이 쓰면 저장된다
- When (o) 허용 상태를 PUBLIC 만으로 저장하고 `member2` 가 SECRET 으로 쓰면 Then 거부된다
- When (p) 글 수정 보호 2개·글 삭제 보호 2개를 저장하고 댓글 2개가 달린 `member2` 의 글을 `member2` 가 고치거나 지우면 Then
  둘 다 거부되고, `member1` 은 허용된다. 대댓글 1개가 달린 댓글도 댓글 보호 1개에서 같은 결과다
- When (q) 일수 보호 글 30일을 저장하고 40일 전 글(`regdate` 를 시드로 조정)을 `member2` 가 고치면 Then 거부된다. 댓글 일수 보호도 같다
- When (r) 최고 관리자 글 보호(수정·삭제, 미저장 기본 켜짐)에서 `member1` 이 `admin` 의 글을 고치거나 지우면 Then 거부되고,
  `admin` 은 허용된다. 보호를 끄면 `member1` 이 허용된다
- When (s) 자리 남김 `only_comment` 에서 대댓글이 있는 댓글 A 와 없는 댓글 B 를 지우면 Then A 자리에 "삭제된 댓글"이 남아 대댓글이
  그 아래 보이고, B 는 사라진다. `yes` 면 B 자리에도 남고, `no`(미저장 기본값)면 둘 다 사라진다
- When (t) 댓글 시 글 갱신이 꺼진 상태(미저장 기본값)에서 댓글을 달면 Then 글의 `lastUpdate`·`updateOrder` 가 그대로이고, 켜면
  둘 다 바뀌어 "업데이트순" 정렬의 맨 위로 온다
- 검증:
  1. 추가할 테스트 `packages/document/src/document.list-settings.test.ts`: (a)~(d) 를 목록 조회 함수로 단언. (b)(c) 는
     값 true·false 각각의 공지 영역 조회 여부와 일반 목록의 `isNotice` 조건을 단언
  2. 추가할 테스트 `apps/web/app/[mid]/page.metadata.test.ts`: `generateMetadata` 반환값의 `robots` 가 `all` → 색인·추적 허용,
     `noindex` → 색인 금지, 미저장 → `robots` 키 없음(전역값 사용)이고, 페이지 인스턴스도 keywords·description 을 낸다.
     작성 시점에는 `moduleCode !== 'board'` 분기(`apps/web/app/[mid]/page.tsx:47`)가 `{}` 를 돌려주고 게시판도 robots 를
     내지 않으므로 실패한다
  3. grep(보조) `grep -nE 'orderType|searchListCount|headerText' packages/db/prisma/schema.prisma` 기대 1 이상, 기준선 0
  4. 프로덕션 모드 브라우저·curl: (b)·(c) 를 `/free` 에서 확인. (f) 저장 후
     `curl -s http://localhost:3000/free | grep -c 'name="robots" content="index, follow"'` 기대 1. 작성 시점 기준선 0 —
     지금 응답의 robots 는 전역 `content="noindex, nofollow"` 뿐이다(`apps/web/app/layout.tsx:30`, `research.md` §2.14)
  5. (h): 마이그레이션 전후 SQL `select count(*) filter (where "exceptNotice"), count(*) from boards` 를 progress.md 에 남기고,
     개발 DB(전부 false)에서 마이그레이션 뒤 값이 모두 true 인지 확인. 이전 전 false 였던 게시판의 공지 위치는 1번 테스트의
     true 케이스와 같다
  6. (i): 추가할 테스트 — 목록 렌더의 머리 열이 저장 항목·순서와 같고, 미저장이면 지금 6열. 작성 시점에는 열이
     `packages/board/src/routes/index-page.tsx:163-168` 에 고정이라 실패한다
  7. (j)~(t): 추가할 테스트 `packages/document/src/board-rules.test.ts`·`packages/comment/src/board-rules.test.ts`(권고 위치) —
     사례마다 도메인 쓰기·수정·삭제 함수를 직접 불러 거부 오류 또는 저장 결과를 단언하고, 방문자 tRPC 경로(`routers/content/document.ts`·
     `comment.ts`)도 같은 함수를 거치는지 caller 로 한 사례씩 단언. 작성 시점 기준선:
     `git grep -nE "\.(consultation|useAnonymous|documentLengthLimit|commentLengthLimit|protectDeleteContent|protectUpdateContent|protectDeleteComment|protectUpdateComment|useStatus)\b" HEAD -- apps packages`
     에서 테스트·픽스처를 빼면 `packages/board/src/on-install.ts` 시드 4줄뿐이라 규칙을 읽는 코드가 없고,
     `git grep -nE "u202[eE]|u3164|\\p\{M\}" HEAD -- apps packages` 0건, 인라인 데이터 URL 판정 0건(`research.md` §2.16).
     (t) 는 지금 댓글 작성이 `commentCount` 증가로 글 행을 갱신해(`packages/comment/src/service.ts:119-121`) `@updatedAt` 이
     `lastUpdate` 를 바꾸므로 꺼짐 사례가 실패한다고 읽힌다(코드 읽기 — 테스트가 첫 실행에서 확인)
  8. 프로덕션 모드 브라우저: (j)(k)(s) 를 `/free` 에서 확인

## AC-CONT-003 — 일괄 설정과 목록 검색 (REQ-CONT-003)

- Given 게시판 2개(`notice`·`free`)
- When 관리자가 게시판 목록에서 두 게시판을 선택해 설명 "일괄"·레이아웃·스킨·모듈 분류를 적용하면
- Then 두 게시판 모두 그 값으로 바뀐다
- And 설명 "삭제"를 고르고 적용하면 두 게시판의 설명이 비워진다
- And 적용 중 한 게시판에서 오류가 나면 두 게시판 모두 바뀌지 않는다(한 트랜잭션)
- And 101개를 선택해 보내면 거부된다
- And 목록 검색에서 mid `fre` 로 찾으면 `free` 만 남는다
- When 글 9건이 있는 `free` 의 삭제 버튼을 누르면 Then 확인 대화상자에 mid 와 함께 글 수 9가 보이고, 취소하면 아무것도 바뀌지 않는다
- 검증:
  1. 추가할 테스트 `apps/web/server/api/routers/admin/module.bulk-settings.test.ts`: 적용·삭제 옵션·원자성·100건 상한·검색.
     삭제 확인 컴포넌트 테스트: 글 수가 렌더되는지. 작성 시점 `apps/web/components/admin/DeleteModuleButton.tsx:54` 는 mid 만
     보이고 `git grep -nE "documentCount|글 수|게시물" HEAD -- apps/web/components/admin/DeleteModuleButton.tsx` 0건
  2. grep(보조) `grep -rn '일괄 설정' apps/web/app/admin/modules apps/web/app/admin/pages` 기대 1 이상, 기준선 0.
     지금 일괄 입력은 `enum(['enable', 'disable', 'delete'])` 1종뿐이다(`routers/admin/module.ts`)
  3. 프로덕션 모드 브라우저: `/admin/modules` 에서 선택·적용 후 SQL
     `select mid, description from module_instances order by id` 가 적용값

## AC-CONT-004 — 권한 단계·관리자 지정 (REQ-CONT-004)

- Given `free` 에 접근 권한 = "로그인 회원", 쓰기 = "게시판 관리자만"을 저장하고, `member1` 을 `free` 관리자로 지정했다
- When 비로그인 방문자가 `/free` 를 열면 Then 목록이 아니라 접근 거부 화면이다
- When 관리자로 지정되지 않은 일반 회원이 글쓰기를 열면 Then 거부된다
- When `member1` 이 글쓰기·다른 회원 글 수정·삭제를 하면 Then 모두 허용된다
- And 기존 그룹 배열로 저장된 권한은 지금과 같은 판정 결과를 낸다
- 검증:
  1. 추가할 테스트 `packages/board/src/permissions.levels.test.ts`: 단계 4종 × 액션, 관리자 지정, 기존 배열 저장값 회귀
  2. grep(보조) `grep -nE "'access'|'manager'" packages/board/src/permissions.ts` 기대 2 이상, 기준선 0
  3. 프로덕션 모드 브라우저: 비로그인 `/free`, `member1` 로그인 후 쓰기

## AC-CONT-005 — 스킨 선택·스킨 변수 (REQ-CONT-005)

- Given 게시판·페이지·설문에 기본 스킨이 등록되어 있다
- When 관리자가 페이지 스킨 화면에서 `display_title` 을 끄고 저장하면 Then 그 페이지 방문자 화면에 제목이 없다
- When 게시판 스킨 화면에서 스킨을 고르고 저장하면 Then 새로고침 후 선택이 유지되고 방문자 화면이 그 스킨으로 그려진다
- When 저장된 스킨이 등록 목록에 없으면 Then 방문자 화면은 기본 스킨으로 그려지고 오류가 나지 않는다
- 검증:
  1. 추가할 테스트: 스킨 해석(없는 스킨 → 기본), 스킨 변수 저장·재조회, 페이지 렌더의 `display_title` 분기
  2. SQL `select "moduleType", count(*) from skins group by 1` 에 board·page·poll 이 각 1 이상. 작성 시점 `skins` 0행
  3. grep(보조) `grep -rn 'resolveSkin(' apps packages --include=*.ts --include=*.tsx | grep -v '\.test\.\|skin-resolver.ts'`
     기대 1 이상, 기준선 0

## AC-CONT-006 — 게시판 추가 설정 (REQ-CONT-006)

- Given `free` 에 `notice` 를 포함 게시판으로, 포함 일수 7, 공지 제외로 저장했다
- When `notice` 에 오늘 일반 글 1건·공지 1건, 10일 전 일반 글 1건이 있고 방문자가 `/free` 를 열면
- Then 오늘 일반 글만 `free` 목록에 함께 정렬되어 보이고, 10일 전 글과 공지는 없다
- And 공지 포함으로 바꾸면 `notice` 의 오늘 공지도 보인다
- 검증:
  1. 추가할 테스트 `packages/document/src/document.include-boards.test.ts`
  2. grep(보조) `grep -rniE 'includeModules|includeDays|include_modules' apps packages --include=*.ts --include=*.tsx | grep -v node_modules`
     기대 1 이상, 기준선 0

## AC-CONT-007 — 모듈 분류 (REQ-CONT-007)

- Given 관리자로 로그인
- When 모듈 분류 화면에서 "커뮤니티"를 만들고 `free` 를 그 분류로 지정한 뒤 게시판 목록을 "커뮤니티"로 거르면
- Then `free` 만 보인다
- When "커뮤니티"의 이름을 "모임"으로 바꾸면 Then 목록·설정 화면 모두 "모임"으로 보인다
- When "모임"을 지우면 Then `free` 는 미분류가 되고 삭제·목록 조회에 오류가 없다
- 검증:
  1. 추가할 테스트: 분류 생성·이름 변경·삭제 후 소속 인스턴스 분류 NULL
  2. grep(보조) `grep -rliE 'modulecategor|module_categor' apps/web/app apps/web/server packages/db/prisma/schema.prisma`
     기대 1 이상, 기준선 0
  3. 삭제 후 SQL: `module_instances` 의 `free` 행 분류 열이 NULL

## AC-CONT-008 — 모듈 복사 (REQ-CONT-008)

- Given `free` 에 설정·권한·스킨 변수·포인트 금액(`pointPerDocument` 등과 `pointOverrides`)·확장 변수 2개·분류 1개·글 1건이 있다
- When 관리자가 `free` 를 mid `free2`(브라우저 제목 없음)·`free3`(브라우저 제목 "셋") 로 복사하면
- Then 두 인스턴스가 생기고, `free2` 의 브라우저 제목은 `free2` 이며, 설정·권한·스킨 변수·포인트 금액·확장 변수가
  원본과 같고, 글·분류는 0건이다
- When mid 목록에 이미 있는 `notice` 가 섞여 있으면 Then 아무 인스턴스도 생기지 않고 `notice` 가 실패 mid 로 보고된다
- And mid 11개를 보내면 거부된다
- 검증:
  1. 추가할 테스트 `apps/web/server/api/routers/admin/module.copy.test.ts`: 복사 범위, 원자적 거부, 개수 상한
  2. grep(보조) `grep -rnE 'copyModule|CopyModule|copy-module' apps/web/app apps/web/server packages --include=*.ts --include=*.tsx | grep -v node_modules`
     기대 1 이상, 기준선 0

## AC-CONT-009 — 분류·확장 변수 수정과 쓰기 경로 (REQ-CONT-009)

- Given `free` 에 분류 2개, 확장 변수 2개
- When 관리자가 분류 1개의 제목·설명·색·상위·허용 그룹·펼침·기본값·순서를 바꾸고, 분류 선택 숨김·분류 없는 글 허용을
  켜고, 확장 변수 1개의 이름·형식·필수·검색·옵션·기본값을 바꾸고 순서를 뒤집은 뒤 새로고침하면
- Then 모든 값과 순서가 유지된다
- And 각 생성·수정·순서 변경·삭제가 AdminLog 를 정확히 1행 남긴다(REQ-CONT-025 대상 형식)
- 검증:
  1. grep `grep -rnE 'prisma\.(documentCategory|documentExtraKey)\.(create|update|delete|deleteMany|updateMany)' apps/web/app/admin`
     기대 0. 기준선 4(`categories/page.tsx:60,83`, `extra-keys/page.tsx:67,93`)
  2. grep(보조) `grep -rnE '(category|contentExtraKey)\.(update|reorder)' apps/web/app --include=*.ts --include=*.tsx | grep -v '\.test\.'`
     기대 2 이상, 기준선 0
  3. 추가할 테스트: 화면 액션 → 라우터 호출 단언, 수정·순서 변경 재조회, 작업별 감사 행 1건

## AC-CONT-010 — 조회 수 (REQ-CONT-010)

- Given 글 A(작성자 `admin`, 작성 IP X)가 있고 조회 수 0
- When 옵션 `once`(기본)에서 `member1` 이 새 브라우저 세션으로 A 를 두 번 열면 Then 조회 수 1
- And `admin` 이 열거나 IP X 에서 열면 증가하지 않는다
- When 옵션 `some` 이면 Then 작성자도 세션당 1회 증가한다
- When 옵션 `all` 이면 Then 열 때마다 증가한다
- When 옵션 `none` 이면 Then 증가하지 않는다
- And 문서 설정 화면에서 옵션을 바꿔 저장해도 `allowGuestWrite`·`pageSize`·`sortOrder` 값이 그대로이고, 그 저장은 감사 행
  1건(`settings:document.config`)만 남긴다
- Given (아이콘) `free` 에 방금 쓴 글 N, 2일 전에 쓰고 1시간 전에 고친 글 U, 2일 전에 쓰고 고치지 않은 글 O, 비밀 글 S, 첨부가
  있는 글 F(모두 2일 전 작성, `regdate`·`lastUpdate` 는 시드로 조정)
- When 문서 설정 화면에서 아이콘 세트를 기본 세트로 저장하고 `/free` 를 열면
- Then N 옆에 "새 글", U 옆에 "수정 글", S 옆에 "비밀", F 옆에 "첨부" 아이콘이 보이고 O 옆에는 아무 아이콘도 없다
- And 아이콘 세트를 고르지 않은 상태(미저장)에서도 같은 결과다(레거시와 같게 기본 세트)
- 검증:
  1. 추가할 테스트: 4개 옵션 × (작성자·타인·같은 IP·같은 세션 재방문), 문서 설정 저장의 감사 행 수. 작성 시점에는 저장이
     키마다 1행 + `auditLogger` 1행을 쓰므로(`routers/admin/document.ts:82-120`, 키 3개) 행 수 단언이 실패한다
  2. grep(보조) `grep -rnE 'readedCount: *\{ *increment' apps packages --include=*.ts --include=*.tsx | grep -v node_modules`
     기대 1 이상, 기준선 0
  3. 프로덕션 모드 브라우저 후 SQL `select max("readedCount") from documents` 가 1 이상. 작성 시점 0
  4. 아이콘: 추가할 테스트 — 아이콘 판정 함수(새 글 12시간·수정 글 12시간·비밀·첨부, 새 글이면 수정 글 아님)와 목록 렌더가 각
     글 옆에 맞는 아이콘을 그리는지. 작성 시점 기준선: 목록 제목 옆에는 댓글 수만 있고(`index-page.tsx:182-183`),
     `git grep -nE "isNew|NewIcon|newIcon|docIcons|icons" HEAD -- packages/board/src/routes/index-page.tsx apps/web/app/admin/documents` 0건

## AC-CONT-011 — 문서 별칭 (REQ-CONT-011)

- Given 글 2건
- When 관리자가 별칭 화면에서 글 1에 별칭 `hello` 를 주면 Then 목록에 보이고 제목·별칭 검색으로 찾힌다
- When 글 2에 같은 `hello` 를 주면 Then 거부되고 글 1의 별칭은 그대로다
- When 글 1의 별칭을 지우면 Then 목록에서 사라진다
- 검증:
  1. grep(보조) `grep -rnE 'listAliases|setAlias' apps/web/app --include=*.ts --include=*.tsx` 기대 2 이상, 기준선 0
  2. 추가할 테스트: 화면 액션의 중복 거부·해제

## AC-CONT-012 — 신고 수·신고 로그·신고 취소 (REQ-CONT-012)

- Given 글 A 를 회원 2명이, 댓글 B 를 회원 1명이 서로 다른 사유로 신고했다
- When 관리자가 신고 문서 화면을 열면 Then A 의 신고 수 2 가 보이고, A 의 신고 로그에 신고자·사유·시각 2행이 있다
- When A 를 선택해 "재신고 방지" 없이 신고 취소하면 Then A 는 신고 목록에서 사라지고, 같은 회원이 A 를 다시 신고할 수 있다
- When B 를 "재신고 방지"로 취소하면 Then B 는 신고 목록에서 사라지고, 같은 회원의 재신고는 중복으로 거부되며, 취소된
  신고는 댓글 자동 숨김 임계치 계산에 들어가지 않는다
- 검증:
  1. 추가할 테스트 `apps/web/server/api/routers/admin/moderation.cancel.test.ts`: 두 취소 방식 뒤 `reportDocument` 호출의
     성공·`DuplicateReportError`, 댓글 임계치 계산이 `resolved = false` 만 센다
  2. grep(보조) `grep -rniE 'preventRedeclare|prevent_redeclare' apps packages --include=*.ts --include=*.tsx | grep -v node_modules`
     기대 1 이상, 기준선 0
  3. 프로덕션 모드 브라우저: 신고 로그 화면 확인

## AC-CONT-013 — 검색 대상·댓글 휴지통 필터와 일괄 휴지통·작성자/IP 차단 (REQ-CONT-013)

- Given 일반 회원 C 의 글 2건(작성 IP Y), 관리자 `admin` 의 글 1건(작성 IP Z, Z ≠ Y), 차단 IP 목록에 Y·Z 없음
- When 문서 목록에서 검색 대상 "작성자 닉네임"으로 C 의 닉네임을 찾으면 Then C 의 글 2건만 나온다
- And 검색 대상 IP·작성자 아이디·제목+내용도 각각 동작하고, 댓글 목록은 휴지통 상태로 거를 수 있다
- And 댓글 목록에서 댓글 2건을 골라 "휴지통"으로 보내면 두 댓글이 휴지통(댓글 유형)에 나타나고, "삭제"로 보내면 영구 삭제된다
- When 세 글을 선택해 "작성자 차단·IP 차단"으로 휴지통에 보내면
- Then C 의 회원 상태가 거부로 바뀌고 C 의 세션이 무효화되며, `admin` 의 상태는 바뀌지 않고, 차단 IP 목록에 Y 와 Z 가 각각
  1번 들어간다(관리자 글의 IP 도 포함, 레거시와 같음)
- And 그 뒤에도 `admin` 은 IP Z 에서 관리자 화면을 쓸 수 있다
- 검증:
  1. 추가할 테스트: 차단 경로가 `changeUserStatus` 를 C 에 정확히 1회 부르고 `admin` 에는 부르지 않음, IP 중복 제거와 Y·Z
     포함, 댓글 일괄 휴지통 이동이 `deletedAt` 을 채우고 `admin.trash.listComments` 에 나타남
  2. grep(보조) `grep -rniE 'denyAuthors|deny_authors|denyIps' apps packages --include=*.ts --include=*.tsx | grep -v node_modules`
     기대 1 이상, 기준선 0. 작성 시점 댓글 일괄 처리 입력은 `commentIds` 하나뿐이다(`routers/admin/comment.ts:55-66`)

## AC-CONT-014 — 파일·휴지통·설문 목록 검색 (REQ-CONT-014)

- Given 두 게시판에 첨부와 휴지통 항목, 설문 2개
- When 파일 목록을 게시판으로 거르고 업로더로 찾으면 Then 조건에 맞는 파일만 남는다
- When 휴지통을 게시판·제목·옮긴 관리자로 거르면 Then 조건에 맞는 항목만 남는다
- When 설문 목록을 제목으로 찾으면 Then 맞는 설문만 남는다
- 검증:
  1. 추가할 테스트(주 판정): `admin.file.list`·`admin.trash.list`·`admin.poll.list` 를 caller 로 불러 두 게시판의 시드 데이터에서
     필터 결과 id 집합을 equal 로 단언. 작성 시점에는 `admin.file.list` 입력에 게시판·업로더 필터가 없고 `admin.poll.list` 는
     입력이 없어(`apps/web/app/admin/polls/page.tsx:32` `caller.admin.poll.list()`) 단언이 실패한다
  2. grep(보조) `grep -nE 'boardId: *z\.' apps/web/server/api/routers/admin/file.ts` 기대 1 이상, 기준선 0

## AC-CONT-015 — 휴지통 선택 일괄 처리 (REQ-CONT-015)

- Given 휴지통에 문서 3건
- When 2건을 선택해 일괄 복원을 확인하면 Then 그 2건만 복원되고 "2건 성공"이 보이며 나머지 1건은 그대로다
- When 2건을 선택했는데 그중 1건이 다른 탭에서 이미 영구 삭제되었다면 Then 1건 성공·1건 실패와 실패 항목이 보이고
  성공한 1건은 되돌려지지 않으며, 감사 행 1건의 대상이 성공한 1건만 담는다
- And 확인 대화상자에서 취소하면 아무 변화가 없다
- 검증:
  1. grep(보조) `grep -nE 'type="checkbox"|<Checkbox' apps/web/app/admin/trash/TrashClient.tsx` 기대 1 이상, 기준선 0
  2. 추가할 테스트: 부분 실패 결과 형태, 성공분 유지, 감사 행의 대상

## AC-CONT-016 — 흡수 기준 (REQ-CONT-016)

공통: 아래 a~e 는 **런타임 검증 필요** 항목이다. 모두 "공통 검증 절차"의 프로덕션 모드 서버, 실제 개발 DB 로 수행하고,
하이드레이션 확인을 통과한 세션의 결과만 증거로 쓴다. 출처 번호는 `SPEC-CONTENT-PARITY-001/acceptance.md` 의
acceptance 번호다(2026-11-29 실측 파일은 progress 번호를 써서 한 칸 밀려 있음, `research.md` §6).
작성 시점 상태: 2026-11-29 실측에서 7건 모두 미확인(`.moai/state/collab/content-parity-001-runtime.md`).
감사 기록 조건은 흡수 원문("AuditLog 기록")이 아니라 REQ-CONT-025(작업당 정확히 1행, 대상 목록)에서 온다. 각 절차 전에
`<L>`(admin_logs 최대 id)을 적어 둔다.

### AC-CONT-016a — 휴지통 복원·영구 삭제·비우기 (AC-CPAR-004, AC-CPAR-005)

- Given 휴지통에 문서 3건(그중 1건 P 에 댓글·신고·추천 기록·첨부가 달림)과 삭제된 댓글 1건
- When (a) 문서 1건과 댓글 1건을 각각 복원하고 `/admin/trash` 를 새로고침, (b) P 를 확인 후 영구 삭제, (c) 남은 1건은
  확인 대화상자에서 취소, (d) 비우기를 실행
- Then (a) 두 항목이 휴지통에 없고 원래 게시판·문서에서 다시 보인다 (b)(d) 대상은 DB 에서 사라지고 FK 오류가 없으며, P 의
  연관 댓글·신고·추천 기록 행도 남지 않는다 (c) 는 (d) 전까지 변화 없다
- And 작업마다 감사 행이 정확히 1건이다 — 복원 `document:<id>`·`comment:<id>`, 영구 삭제 `document:<P>`, 비우기 `trash:<범위>`
- 검증: 브라우저 절차 + SQL `select count(*) from document_trash where "documentId" = <복원 id>` → 0,
  `select count(*) from documents where id = <P>` → 0, `select count(*) from document_reports where "documentId" = <P>` → 0,
  `select action, target from admin_logs where id > <L> order by id` → 작업 수와 같은 행 수, 대상 형식 일치. 서버 로그 Prisma 오류 0건

### AC-CONT-016b — 문서 일괄 작업 영속 (AC-CPAR-007)

- Given 문서 2건 선택
- When 휴지통 이동을 확인 후 실행하고 새로고침하면 Then 목록에서 사라지고 `/admin/trash` 에 나타난다
- And 게시판 이동·상태 변경도 새로고침 후 유지된다. 선택 0건에서 일괄 버튼은 오류 없이 안내한다
- And 일괄 작업마다 감사 행이 정확히 1건이고 대상이 `document:<id1>,<id2>`(오름차순)다
- 검증: 브라우저 절차 + SQL `select id, "deletedAt" is not null, status, "boardId" from documents where id in (<ids>)`,
  `select count(*), min(target) from admin_logs where id > <L>` → 작업 1회당 `1|document:<id1>,<id2>`. 작성 시점 기준선(코드 읽기):
  항목마다 1행(`packages/document/src/admin.ts:289`) + `auditLogger` 1행 = 3행

### AC-CONT-016c — TEMP 복구·삭제·페이지네이션·IP 필터·신고 링크 (AC-CPAR-008)

- Given TEMP 문서 1건, 문서 51건 이상, IP 가 기록된 문서
- When (a) TEMP 복구와 다른 TEMP 삭제, (b) "더 보기", (c) IP 클릭, (d) 신고 목록 링크를 차례로 누르면
- Then (a) 상태 전환이 새로고침 후 유지되고 (b) 다음 페이지가 붙고 (c) 그 IP 의 문서만 남고 (d) `/admin/documents/declared` 가 열린다
- And TEMP 영구 삭제의 감사 행은 정확히 1건이고 대상이 `document:<T>` 다
- 검증: 브라우저 절차 + SQL `select status from documents where id = <TEMP id>`, `select target from admin_logs where id > <L>`

### AC-CONT-016d — 댓글 일괄 삭제 영속 (AC-CPAR-010)

- Given 댓글 2건 선택
- When 확인 후 일괄 삭제하고 새로고침하면
- Then 목록에서 사라진 상태가 유지되고, "더 보기"와 신고 목록 링크(`/admin/comments/declared`)가 동작한다
- And 감사 행이 정확히 1건이고 대상이 `comment:<id1>,<id2>` 다
- 검증: 브라우저 절차 + SQL 로 두 댓글의 삭제 상태 확인, `select count(*), min(target) from admin_logs where id > <L>` →
  `1|comment:<id1>,<id2>`. 작성 시점 기준선(코드 읽기): 항목마다 1행(`packages/comment/src/admin.ts:186`) + 1행 = 3행

### AC-CONT-016e — 파일 검색·필터·정렬과 일괄 삭제 (AC-CPAR-011, AC-CPAR-012)

- Given 이름·형식·크기가 다른 첨부 3건 이상(`/api/files/upload` 에 `uploadTargetType=document&uploadTargetId=<글 id>` 로 시드.
  업로드 설정 미설정 상태라 PDF·텍스트도 지금처럼 올라간다, REQ-CONT-017)
- When (a) 파일명 검색, 형식 필터, 크기·다운로드·등록일 정렬과 방향 토글을 각각 적용하고, (b) 첨부 2건을 선택해 확인 후 일괄
  삭제하고 새로고침하면
- Then (a) 목록이 조건대로 바뀐다 (b) 두 첨부가 목록과 저장소 레코드에서 사라지고, 연관 문서의 첨부 목록에서도 없으며, 감사
  행이 정확히 1건이고 대상이 `file:<id1>,<id2>` 다
- 검증: (a) 각 조작 후 화면 첫 행과 SQL `select "sourceFilename" from file_attachments order by …` 첫 행 대조(열 이름은 run-phase 가
  스키마에서 확인). (b) SQL `select count(*) from file_attachments where id in (<ids>)` → 0, `select count(*), min(target) from admin_logs
  where id > <L>` → `1|file:<id1>,<id2>`. 작성 시점 기준선(코드 읽기): 성공 항목마다 1행(`packages/file/src/admin.ts:556`) + 1행 = 3행

## AC-CONT-017 — 업로드·다운로드 설정 적용 (REQ-CONT-017)

- Given A(미설정): 업로드·다운로드 설정에 저장값이 없다(개발 DB 의 지금 상태, `fileUpload = {}`)
- When 회원이 한 글에 PDF 1건(20MB), MP4 1건(60MB), JPEG 10건을 올리고, 4000×3000 JPEG 를 올리면
- Then 모두 허용되고(지금 동작과 같음, 글당 개수·총용량 제한 없음), 저장된 4000×3000 원본의 치수가 그대로다
- And 비로그인 방문자도 첨부 읽기 권한이 있는 글의 첨부를 내려받을 수 있다(지금과 같음)
- Given B(설정 후): 허용 확장자 `jpg, png`, 파일당 1MB, 글당 2개, 글당 총 1.5MB, 이미지 최대 800×800, 초과 이미지 동작
  "리사이즈", 관리자 면제 꺼짐. 다운로드 설정: 회원만, 핫링크 차단 켜짐. 아래 사례의 글 X·Y·Z·W 는 각각 첨부가 없는 새 글이다
- When 회원이 `a.txt` 를 올리면 Then 확장자로 거부
- When 1.2MB `b.jpg` 를 올리면 Then 크기로 거부
- When 글 X 에 0.5MB `c1.jpg`·0.5MB `c2.jpg` 를 올린 뒤(합계 1.0MB) 0.4MB `c3.jpg` 를 올리면
- Then 두 장은 허용되고 세 번째는 **개수**로 거부된다(합계가 1.4MB 로 총용량 1.5MB 이하이므로 거부 사유는 개수뿐이다)
- When 빈 글 Y 에 0.8MB `d1.jpg` 를 올린 뒤 0.8MB `d2.jpg` 를 올리면
- Then 첫 장은 허용되고 두 번째는 **총용량**으로 거부된다(개수 2 는 상한 안이고 합계 1.6MB 가 1.5MB 를 넘는다)
- When 빈 글 Z 에 1200×900·0.5MB `f.jpg` 를 올리면 Then 허용되고, 저장된 이미지가 800×800 안으로 줄어 있다(초과 이미지 동작 = 리사이즈)
- When 관리자 면제를 켜고 관리자가 빈 글 W 에 1.2MB `e.jpg` 를 올리면 Then 허용되지만, 하드코딩 안전 상한을 넘는 파일(예: 11MB
  JPEG, 이미지 MIME 상한 10MB, `mime.ts:36-40`)은 관리자도 거부된다(관리자 설정 값만 면제하고 하드코딩 상한은 면제하지 않음,
  spec.md §4 작성 결정)
- When 비로그인으로 다운로드하면 Then 거부, 다른 사이트 `Referer` 로 요청하면 Then 거부, 같은 사이트 Referer 는 허용
- When 관리자가 업로드 설정 값을 지워 저장하면 Then A 의 동작으로 돌아간다
- 검증:
  1. 추가할 테스트 `apps/web/app/api/files/upload/route.settings.test.ts`(A·B 업로드 케이스 전부, 거부 사유 코드 단언),
     `apps/web/app/api/files/[id]/download/route.settings.test.ts`(A·B 다운로드)
  2. 작성 시점 기준선: B 의 거부 케이스는 지금 모두 허용된다(업로드는 MIME·크기 상한만 본다, `research.md` §2.11).
     A 는 지금 통과한다 — 회귀 방지 케이스이며, 게터 기본값(확장자 5종·10MB·10개·1920×1080)을 그대로 적용하는 구현은 A 에서 실패한다
  3. grep(보조) `grep -rnE 'getFile(Upload|Download)Settings' apps/web/app/api packages/file/src --include=*.ts --include=*.tsx | grep -v '\.test\.'`
     기대 1 이상, 기준선 0
  4. 롤아웃: 마이그레이션 전 `select key, value from site_settings where key in ('fileUpload','fileDownload')` 결과와, 비어 있지 않은
     이전 값을 보관 키로 옮긴 결과를 progress.md 에 남긴다(개발 DB 는 둘 다 `{}`)

## AC-CONT-018 — 이미지 처리·링크·인라인·색인·변경 기록 (REQ-CONT-018)

- Given 업로드 설정 화면과 다운로드·기타 설정 화면
- When 관리자가 REQ-CONT-018 의 필드 전부를 바꿔 저장하고 새로고침하면 Then 값이 유지된다
- And EXIF 제거를 끄고 EXIF 가 있는 JPEG 를 올리면 EXIF 가 남고, 켜면 제거된다. 저장값이 없을 때 두 토글은 켜짐이고
  EXIF 는 제거된다(지금 동작과 같음)
- And 품질 50 으로 두고 올린 JPEG 는 품질 90 일 때보다 작다
- And 형식 자동 변환 png→webp 를 켜면 변환 생략 크기보다 큰 PNG 는 webp 로 저장된다
- And 인라인 확장자에 `pdf` 를 넣으면 pdf 다운로드 응답이 `Content-Disposition: inline` 이고, 색인 허용 확장자에 없는 형식은
  `X-Robots-Tag: noindex` 다
- And 변경 기록을 켜고 첨부를 추가·삭제하면 기록 2행(추가·삭제, 시각·파일·크기)이 생기고, 끄면 생기지 않는다
- 검증:
  1. 추가할 테스트: 이미지 처리 단계의 설정 분기(EXIF·회전·품질·변환, 미설정 기본값 포함), 다운로드 헤더, 변경 기록
  2. grep(보조) `grep -rniE 'autorotate|removeExif|saveChangelog|imageQuality|inlineDownload' apps/web/app/admin/files apps/web/server/api/routers/admin/file.ts packages/admin/src/settings.ts packages/file/src --include=*.ts --include=*.tsx | grep -v '\.test\.'`
     기대 5 이상, 기준선 0(대소문자 무시 `exif` 는 `image-pipeline.ts` 주석에 5줄 있으므로 패턴에 넣지 않았다)

## AC-CONT-019 — 파일 편집 (REQ-CONT-019)

- Given 1000×800 JPEG 첨부 1건
- When 관리자가 파일 목록에서 그 파일을 열어 표시 이름을 바꾸고, 500×400·webp·품질 80 으로 편집하면
- Then 목록에 새 이름이 보이고, 저장된 파일이 500×400 webp 이며, DB 의 크기·치수가 새 파일과 같다
- 검증:
  1. 추가할 테스트(주 판정): 이름 변경·이미지 편집 프로시저를 caller 로 불러 첨부 레코드의 표시 이름·크기·치수와 저장소 파일의
     치수·형식을 단언. 작성 시점에는 해당 프로시저가 없다(`grep -nE 'rename|editImage' apps/web/server/api/routers/admin/file.ts` 0건)
  2. 프로덕션 모드 브라우저: 파일 목록 → 편집 화면 → 저장 → 목록의 새 이름

## AC-CONT-020 — 스팸필터 일괄 등록·차단 설정·캡차 단일 저장소 (REQ-CONT-020)

- Given 관리자로 로그인
- When 차단 IP 화면에 3줄(`1.1.1.1 // 설명A`, `2.2.2.2`, `1.1.1.1`)을 넣으면 Then 서로 다른 2개가 등록되고 설명이 붙는다.
  금지어도 같은 방식이다
- When 차단 설정에서 대상 동작·사용자 메시지·IPv4 24·IPv6 64·예외 IP 를 저장하면 Then 차단 IP 대역의 요청이 거부되며
  저장한 메시지가 보이고, 예외 IP 는 통과한다
- When 스팸필터 캡차 화면에서 대상 동작 "로그인"을 켜고 Turnstile 키·테마·크기·대상(비회원만)·빈도(세션당 1회)를 저장하면
- Then 보안 설정 화면에 같은 값이 보이고, 로그인 화면이 그 설정으로 캡차를 요구한다
- And 캡차 화면의 제공자 선택에는 Turnstile 만 있다
- And 저장 1회의 감사 행은 정확히 1건(`settings:spamfilter.captcha`)이고, 어느 행에도 시크릿 평문이 없다
- And 기존 `captcha` 행이 있는 DB 에서 `triggers: ['login','comment']`, `provider: 'turnstile'`, 키 값이 있고 `security.captcha.*` 가
  비어 있으면, 이전 뒤 로그인 대상·Turnstile 키는 옮겨지고 `comment` 는 옮겨지지 않으며(댓글 대상은 꺼짐 그대로) 원래
  `captcha` 행은 그대로 남는다. `security.captcha.login.enabled` 가 이미 false 로 있으면 옮기지 않는다
- Given (대상 동작 3종) Turnstile 키가 저장되어 있고 대상 동작은 아무것도 켜지 않은 상태(미저장)
- When 비로그인 방문자가 비밀번호 찾기를 요청하고, 글쓰기 권한이 있는 게시판에 비회원 글·댓글을 쓰면 Then 셋 다 캡차 없이
  처리된다(기본 꺼짐, 지금 동작과 같음)
- When 스팸필터 캡차 화면에서 비밀번호 찾기·글 작성·댓글 작성을 켜고 대상 사용자 "비회원만"으로 저장하면
- Then 비로그인 방문자의 비밀번호 찾기 요청·글 작성·댓글 작성은 캡차 응답이 없거나 검증에 실패하면 거부되고 아무것도 만들어지지
  않으며(재설정 토큰·글·댓글 0건), 올바른 응답이면 처리된다. 로그인한 `member1` 의 글·댓글 작성은 캡차 없이 처리된다
- And 대상 사용자를 "모두"로 바꾸면 `member1` 도 캡차를 요구받고, 빈도를 "세션당 1회"로 두면 같은 브라우저 세션의 두 번째
  글 작성은 캡차 없이 처리된다
- And 보안 설정 화면에도 다섯 대상의 켜짐 상태가 같은 값으로 보이고, 공개 캡차 설정 응답에 새 대상 토글이 있되 시크릿은 없다
- 검증:
  1. grep `grep -n "key: 'captcha'" apps/web/server/api/routers/admin/spamfilter.ts` 기대 0, 기준선 4(38·67·79·82행)
  2. grep(보조) `grep -rniE 'ipaddressList|ipaddress_list|wordList|word_list' apps/web/app/admin apps/web/server --include=*.ts --include=*.tsx`
     기대 1 이상, 기준선 0
  3. 추가할 테스트: 스팸필터 캡차 저장 → `security.captcha.*` 키 단언, 이전 규칙(D7 1~5), 감사 행 1건·시크릿 없음, 보안 설정 화면
     기존 테스트(`apps/web/app/admin/settings/security/actions.test.ts`)의 동작 단언 통과 유지. 작성 시점 기준선(코드 읽기):
     보안 설정 저장은 키마다 감사 행을 쓰고 시크릿이 `diff` 에 평문으로 들어간다(`research.md` §2.12)
  4. 대상 동작 3종: 추가할 테스트 — `requestPasswordResetAction`(`apps/web/lib/auth/actions.ts:394`)과 글·댓글 작성 프로시저를
     Turnstile 검증 함수를 대역으로 두고 불러, 대상 꺼짐·켜짐 × 응답 없음·실패·성공 × 비회원·회원 × 대상 사용자·빈도에서 처리
     여부와 생성 행 수를 단언. 작성 시점 기준선: `git grep -nE "captcha\.(recovery|document|comment)" HEAD -- apps packages` 0건 —
     세 경로는 캡차를 검증하지 않으므로 켜짐·응답 없음 사례가 실패한다
  5. 프로덕션 모드 브라우저: Turnstile 테스트 키로 비밀번호 찾기·글쓰기 화면에 위젯이 보이는지(켜짐)·안 보이는지(꺼짐)

## AC-CONT-021 — 캡차 테스트 화면 (REQ-CONT-021)

- Given 캡차 키가 저장되어 있다
- When 관리자가 캡차 테스트 화면을 열면 Then 저장된 제공자·키·테마·크기로 위젯이 그려진다
- When 위젯을 풀고 제출하면 Then "검증 성공"이, 위조 토큰이면 "검증 실패"가 보이고 어떤 설정 행도 바뀌지 않는다
- 검증:
  1. grep(보조) `grep -rliE 'captcha-test|captchaTest|CaptchaTest' apps/web/app/admin` 기대 1 이상, 기준선 0
  2. 추가할 테스트: 검증 결과 표시, `site_settings` 행 수·값 불변
  3. 프로덕션 모드 브라우저 절차(Turnstile 테스트 키 사용)

## AC-CONT-022 — 태그 구분자 (REQ-CONT-022)

- Given 태그 설정 화면
- When 구분자를 쉼표·공백으로 저장하고 회원이 태그 입력에 `가 나,다` 를 넣어 글을 저장하면 Then 태그가 `가`·`나`·`다` 3개다
- When 해시만 저장하고 `#가#나 다` 를 넣으면 Then `가`·`나 다` 2개다
- When 저장값이 없으면 Then 지금처럼 쉼표만 구분한다. Enter 확정은 설정과 무관하게 동작한다
- 검증:
  1. 추가할 테스트(주 판정): 분리 함수 단위 테스트(위 세 경우)와, 태그 입력 컴포넌트·문서 저장 경로가 같은 분리 함수를 쓰는지
     (두 경로에 같은 입력을 넣어 같은 결과). 작성 시점에는 분리 함수가 없고 `TagInput.tsx:121` 이 쉼표·Enter 로 고정이다
  2. grep(보조) `grep -rnE 'getTags|updateTags' apps/web/app --include=*.ts --include=*.tsx | grep -v '\.test\.'` 기대 2 이상, 기준선 0
  3. grep(보조) `grep -rnE 'delimiters|separators' packages/board/src packages/tag/src packages/document/src --include=*.ts --include=*.tsx | grep -v '\.test\.'`
     기대 1 이상, 기준선 0

## AC-CONT-023 — 관리자 가드 (REQ-CONT-023)

- Given 이 SPEC 이 추가·변경한 관리자 표면 목록(progress.md §E.2 에 run-phase 가 기록)
- When 각 표면을 비로그인, 일반 회원, 관리자 IP 제한에 걸린 관리자, 2FA 미완료 관리자로 각각 호출하면
- Then 모두 거부되고 상태가 바뀌지 않는다. 정상 관리자는 허용된다
- And 방문자 경로(첨부 다운로드, 문서 보기, 태그 입력)는 관리자 가드를 요구하지 않는다
- 검증:
  1. 추가할 테스트: 표면마다 요청 단위 가드 테스트. tRPC 는 `protectedAdminProcedure` 사용을, Server Action 은
     `assertAdminServerAction`/`adminServerActionDenied` 호출을, 라우트 핸들러는 `adminServerActionCheck` 호출을 단언
  2. 작성 시점에는 표면 대부분이 없어 이 테스트들이 존재하지 않는다(실패). run-phase 는 progress.md 의 표면 목록 수와
     가드 테스트 수가 같음을 기록한다

## AC-CONT-024 — rhymix-ts 고유 기능 보존 (REQ-CONT-024)

- Given 이 SPEC 의 변경이 모두 들어간 상태
- When 아래 항목을 각각 확인하면
- Then 모두 이 SPEC 이전과 같게 동작한다: URL 차단 목록, 스팸 검토 큐, 게시판별 피드 설정, 위젯 진입, 인덱스 모듈 삭제 거부,
  하드코딩 업로드 상한, 업로드 바이러스 검사, 문서 설정 3종, 설문 설정 2종, 태그 설정 `cloudDisplayCount`·`sortBy`,
  파일 기타 설정 2종, 첨부 읽기 권한 검사, `SPEC-CONTENT-PARITY-001` 의 PASS 기준 9건
- 검증:
  1. 기존 테스트 재실행: `pnpm vitest run packages/spam packages/file apps/web/server/api/routers/admin apps/web/app/api/files apps/web/app/admin/trash`
     (변경 전 기준선 결과를 run-phase 착수 시 progress.md 에 먼저 기록하고 같은 명령의 변경 후 결과와 대조). 감사 행 수를
     단언하는 기존 테스트가 REQ-CONT-025 로 기대값이 바뀌는 경우는 대조표에 "의도된 변경"으로 따로 적는다
  2. `SPEC-CONTENT-PARITY-001/acceptance.md` 의 PASS 기준(001·002·003·006·009·013·014·015·016) 검증 방법 재실행
  3. 이 기준은 회귀 방지용이라 작성 시점에도 통과할 수 있다. 작성 시점 실패 수단이 없다(spec.md §5)

## AC-CONT-025 — 감사 기록 (REQ-CONT-025)

- Given 관리자 `admin` 으로 로그인, 절차 전 `<L>` 기록
- When spec.md REQ-CONT-025 표의 작업과 범위의 기존 작업을 각각 1회 수행하면
- Then 작업마다 `admin_logs` 에 행이 정확히 1건 생기고, `actorId` 가 `admin` 의 id 이며, `target` **열**이 표의 형식과 정확히
  같다. `diff` 안에만 대상이 있는 행은 FAIL 이다
- And 일괄 작업(문서 일괄 처리, 댓글 일괄 휴지통·삭제, 파일 일괄 삭제, 모듈 일괄 처리·일괄 설정, 휴지통 선택 처리)은 항목이
  몇 건이든 1건이고, 대상에 처리된 항목 id 가 오름차순으로 모두 있다. 부분 성공은 성공한 항목만 담고, 성공 0건이면 행이 없다
- And 영구 삭제: `admin.trash.purge` 로 휴지통 문서 P 를, `admin.document.deleteTemp` 로 TEMP 문서 T 를 지우면 대상이 각각
  `document:P`·`document:T` 인 행이 1건씩이다(v0.1.1 의 016h)
- And 설문 생성·수정·삭제·설정, 스팸필터 작업(차단 IP 일괄 등록·삭제, 금지어 일괄 등록·삭제, 차단 설정, 캡차 설정)도 1건만
  남고, 차단 IP·금지어 삭제의 대상은 각각 `spamfilter:denied-ip`·`spamfilter:denied-word` 다
- And 게시판 설정 저장(mid 변경 포함)은 메뉴 항목 주소가 함께 바뀌어도 1건(`board:<id>`)이다
- And 어떤 행의 `target`·`diff` 에도 캡차 시크릿 평문이 없다
- And 가드나 검증에서 거부된 작업은 행을 남기지 않는다
- 검증:
  1. 작업별 테스트에서 생성된 AdminLog 의 행 수와 `target` 을 equal 로 단언. tRPC 는 `auditLogger` 를 거친 caller 호출로, Server
     Action·라우트 핸들러는 직접 호출로 검증
  2. 모든 행의 `target` 이 형식 정규식
     `^(board:[0-9]+|module:[0-9]+(,[0-9]+)*|module-category:[0-9]+|category:[0-9]+|extra-key:[0-9]+|document:[0-9]+(,[0-9]+)*|comment:[0-9]+(,[0-9]+)*|file:[0-9]+(,[0-9]+)*|poll:[0-9]+|trash:(all|document|comment)|spamfilter:(denied-ip|denied-word)|settings:(document\.config|file\.upload|file\.download|file\.other|spamfilter\.block|spamfilter\.captcha|tag\.config|poll\.config))$`
     에 맞는지 단언
  3. 작성 시점 기준선: `trpc.ts:107` `target: ''`, SQL `select count(*) filter (where target = ''), count(*) from admin_logs` →
     `17|17`. 직접 기록 위치(코드 읽기, `research.md` §2.8): 스팸필터 9곳, 설문 4곳(`poll.ts:130,185,215,280`), `module.ts:283`, 문서·댓글·
     파일 일괄 처리의 항목별 기록 3곳(`packages/document/src/admin.ts:289`, `packages/comment/src/admin.ts:186`, `packages/file/src/admin.ts:556`),
     설정 헬퍼 2곳(`routers/admin/document.ts:110`, `routers/admin/settings.ts:217`)
  4. 변경 후 grep: `grep -c 'adminLog.create' apps/web/server/api/routers/admin/poll.ts` 기대 0(기준선 4),
     `grep -n 'adminLog.create' packages/document/src/admin.ts packages/comment/src/admin.ts packages/file/src/admin.ts` 기대 0줄(기준선 3줄),
     `grep -c 'adminLog.create' apps/web/server/api/routers/admin/spamfilter.ts` 기대 4 이하(기준선 9, 남는 곳은 손대지 않는
     요청 제한·URL 차단 목록·검토 큐 `331·397·432·575`. 차단 설정을 `rateLimit.update` 로 만들면 3 이하)

## 완료 조건 (Definition of Done)

- AC-CONT-001~025 와 016a~e 전건 PASS. 016a~e 는 프로덕션 모드 서버의 브라우저 결과와 SQL 출력이 progress.md §E.2 에 있다.
- 판정표 45행 모두 최종 판정 유지(spec.md §2.2), 판정 누락 0.
- v0.2.0 의 "결정 대기" 항목은 2026-11-29 에 모두 결정됐고(v0.3.0), 포함 항목은 REQ-CONT-001·002·003·010·020 과 그 기준에,
  제외 항목은 spec.md §4 에 사유와 함께 있다. run 착수 전 `RT-A1`~`RT-A6` 정리 결과(지운 행 수)가 progress.md 에 있다.
- 변경 패키지·앱 타입 확인 오류 0, 린트 새 오류 0.
- 새 코드 커버리지 85% 이상(변경 파일 기준).
- 마이그레이션은 빈 DB 에서 처음부터 적용했을 때 성공하고, D4 이전 전후의 `exceptNotice` 행 수·이전 전 true 행 id, D8 이전 전
  파일 설정 값, D7 캡차 이전 결과, D15 롤아웃 전 측정(글·댓글 내용 최대 길이, 상담·익명이 켜진 게시판 수)이 progress.md 에 있다.
- `SPEC-CONTENT-PARITY-001` 을 superseded 로 바꾸는 sync 단계 작업 목록(spec.md §2.6)이 progress.md §E.4 에 넘겨져 있다.
