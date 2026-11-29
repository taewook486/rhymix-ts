# SPEC-LEGACY-PARITY-003 — plan

> 마일스톤은 **바뀔 가능성이 큰 결정부터** 놓았다. 데이터 모델(되돌리기 어려움)과 사용자 흐름(검토가 필요함)이
> 앞에 오고, 기존 설정을 실제 동작에 잇는 배선, 흡수 기준의 런타임 검증, 회귀 확인이 뒤에 온다. 시간 추정은 쓰지 않는다.
> 줄 번호는 HEAD `b1ca8a0` 기준이다.

## A.0 티어 판정 — L

- 요구사항 25건(Tier L 상한 25 이내). 수용 기준은 25건 + REQ-CONT-016 의 하위 기준 5건(016a~e) = 실효 29건으로
  상한 25 를 넘는다. 합칠 수 있는 것은 합쳤고(v0.1.1 의 33건 → 29건), 남은 초과 사유는 `acceptance.md` § 수용 기준 수와
  Tier 상한에 있다. v0.3.0 에서 범위에 든 항목은 기존 요구(REQ-CONT-001·002·003·010·020)를 넓히고 기존 기준 안에 사례를
  더해 두 수 모두 그대로다.
- 예상 변경 파일 50개 이상(A.3), Prisma 스키마·마이그레이션 포함 → Tier L.
- 콘텐츠 영역을 나누려면 `SPEC-LEGACY-PARITY-000` 을 다시 개정해야 하고(REQ-LGP-001 이 영역 SPEC 을 10개로 묶고, v0.3.0 이
  이 SPEC 의 판정 대상을 45 act 로 정함, spec.md §2.5) 흡수 기준 추적이 두 SPEC 으로 갈라진다. 분할 비용이 크다고 보고
  한 SPEC 으로 둔다.
- 결과: 5개 산출물(spec·plan·acceptance·design·research) + progress. Tier L 의 기본 경로는 Route B(PR 경로)이므로
  run 착수 시 오케스트레이터가 브랜치·PR 전략을 확인한다.
- `depends_on` 없음. 000(draft)·002(draft)는 `related_specs` 다. 다만 A.2 의 실행 순서 제약이 있다.

## A.1 마일스톤

### M1 — 데이터 모델과 마이그레이션 (Priority High — 되돌리기 가장 어려움)

- 대상 REQ: REQ-CONT-001(새 열, 게시판 기능 필드 D15), 002(공지 의미 D4, robots 미저장 상태 D1), 007(모듈 분류, D3),
  009(게시판 분류 옵션, D2), 017(업로드 설정 미설정 상태와 롤아웃 전 저장값 보관, D8), 018(파일 변경 기록 테이블, D8)
- 작업:
  1. `Board` 에 정렬 방향·검색 결과 목록 수·머리 텍스트·꼬리 텍스트·분류 선택 숨김·분류 없는 글 허용 열 추가(D1·D2)
  2. `ModuleInstance` 에 robots(null 허용 — 미저장 = 전역값)·메타 키워드·메타 설명·모듈 분류 외래 키 추가(D1·D3)
  3. 모듈 분류 모델 신설, 삭제 시 `SET NULL`(D3)
  4. 공지 제외 의미 정리(결정됨, D4): 기본값 true, 기존 false → true 이전. 적용 전
     `select count(*) filter (where "exceptNotice"), count(*) from boards` 결과와 true 행 id 목록을 progress.md 에 기록
     (true 행 = 화면이 바뀌는 게시판)
  5. 업로드·다운로드 설정 롤아웃 준비(결정됨, D8): 적용 전 `fileUpload`·`fileDownload` 값을 progress.md 에 기록하고,
     비어 있지 않은 이전 값은 읽지 않는 보관 키로 옮긴다
  6. 파일 변경 기록 테이블(D8)
  7. 게시판 기능 필드 열(D15): 목록 항목(null 허용)·익명 이름·관리자 익명 면제·특수 문자 정리(기본 true)·인라인 데이터 URL
     상한(KB, null 허용)·댓글 삭제 자리 남김(`no`·`yes`·`only_comment`, 기본 `no`)·댓글 시 글 갱신(기본 false)·글·댓글 일수 보호
     (기본 0)·최고 관리자 글 수정·삭제 보호(기본 true). 기존 열(상담·익명·허용 상태·길이 제한·보호 개수)은 그대로 쓴다.
     적용 전 D15 의 롤아웃 측정 SQL(글·댓글 내용 최대 길이, 상담·익명이 켜진 게시판 수)을 progress.md 에 기록
- 착수 시 정리(2026-11-29 사용자 결정): 런타임 실측이 개발 DB 에 남긴 글 6건을 지운다. 지우기 전
  `select id, title from documents where title like 'RT-%' order by id`(작성 시점 6행, id 6~11)와 연관 행 수
  (`comments`·`file_attachments`·`document_tags`·`trash` 에서 그 id 를 가리키는 행, 실측 기록상 0)를 progress.md 에 남기고
  `DELETE FROM documents WHERE title LIKE 'RT-%';` 를 실행한 뒤 지운 행 수(기대 6)를 기록한다. 흡수 기준 016a~e 의 검증
  데이터는 그 뒤에 새로 시드한다.
- 착수 전 실측: `admin.module.update` 의 페이지 `grant` 저장이 실제로 되는지 확인(`research.md` §5). 결과에 따라 M3 의
  페이지 권한 저장 경로가 정해진다. 댓글 작성이 글의 `lastUpdate` 를 바꾸는지(`research.md` §2.16, 코드 읽기)도 실행으로
  확인해 D15 `update_order_on_comment` 행의 "지금 동작"을 progress.md 에 고정한다.
- 파일: `packages/db/prisma/schema.prisma`, `packages/db/prisma/migrations/<new>/migration.sql`,
  `packages/board/src/config.ts`, `packages/board/src/on-install.ts`

### M2 — 게시판·페이지 기본 설정 화면과 방문자 적용 (Priority High — 사용자 흐름)

- 대상 REQ: REQ-CONT-001·002·003(삭제 확인 글 수), REQ-CONT-007 의 개별 설정 분류 선택
- 작업 (가) 설정과 표시: 게시판 설정 저장 프로시저·페이지 설정 저장 프로시저(D1, 전체 검증 후 한 트랜잭션), 게시판 설정
  화면(기존 `ModuleEditForm` 확장 또는 새 화면 — D15 의 새 필드 전부 포함), 페이지 편집 폼 필드 추가와 페이지 설정 Server
  Action 의 프로시저 경유 전환(감사 1행). mid 변경(형식·중복 검사, 메뉴 항목 주소 갱신, D15-6). 방문자 목록의 정렬 기본값·
  방향, 공지 표시(D4), 검색 결과 목록 수, 목록 항목(D15-7), 머리·꼬리 텍스트, 게시판·페이지 메타데이터(robots 우선순위
  D1-6). 게시판 삭제 확인 대화상자의 글 수.
- 작업 (나) 쓰기·수정·삭제 규칙(D15 적용 지점): 상담 모드, 익명 이름, 특수 문자 정리, 인라인 데이터 URL·길이·허용 상태
  제한, 수정·삭제 보호(댓글 수·대댓글 수·일수·최고 관리자 글), 댓글 삭제 자리 남김, 댓글 시 글 갱신. 규칙은 방문자 쓰기
  경로가 모두 지나는 도메인 함수 한 곳에 두고, 호출자를 전부 센 목록을 progress.md 에 남긴다. 게시판 관리자 판정은 M3 의
  판정 함수를 쓰므로 (나)의 관리자 면제 사례는 M3 뒤에 마저 검증한다.
- 화면 흐름 결정(검토 대상): 레거시처럼 한 화면에 모든 필드를 둘지, 기본·목록·기능·보호 탭으로 나눌지는 run-phase 설계
  단계에서 정한다. 어느 쪽이든 저장은 한 번에 전체를 검증한다.
- 파일: `apps/web/server/api/routers/admin/module.ts` 또는 새 게시판 설정 라우터, `apps/web/server/api/routers/admin/index.ts`,
  `apps/web/app/admin/modules/[id]/edit/_components/ModuleEditForm.tsx`, `apps/web/app/admin/pages/[instanceId]/edit/_components/PageEditForm.tsx`,
  `apps/web/app/admin/pages/[instanceId]/edit/actions.ts`, `apps/web/components/admin/DeleteModuleButton.tsx`(글 수),
  `packages/document/src/document.ts`(목록 정렬·공지·상담 모드·글 쓰기·수정 규칙), `packages/document/src/trash.ts`(삭제 보호),
  `packages/comment/src/service.ts`(댓글 쓰기·수정·삭제 규칙, 자리 남김, 글 갱신), `packages/board/src/routes/index-page.tsx`
  (목록 항목), `packages/board/src/routes/*`(보기·쓰기 화면의 상담·익명 표시), `apps/web/server/api/routers/content/{document,comment}.ts`,
  `apps/web/app/[mid]/page.tsx`(메타데이터)

### M3 — 권한 단계·게시판 관리자 (Priority High — 데이터 형태와 판정 변경)

- 대상 REQ: REQ-CONT-004
- 작업: 권한 저장 형태 확장(D12, 읽기 호환), `access`·`manager` 액션, 게시판·페이지 관리자 지정, 판정 함수,
  권한 화면 2개.
- 파일: `packages/board/src/permissions.ts`, `apps/web/app/admin/boards/[mid]/permissions/page.tsx`, 페이지 권한 화면
  (`PageEditForm.tsx` 또는 신규), 방문자 경로의 권한 판정 호출부(`packages/board/src/routes/*`, `apps/web/app/[mid]/**`)
- 주의: 판정 함수는 방문자 목록·보기·쓰기 전부가 쓰는 공용 경로다. 기존 그룹 배열 저장값이 같은 결과를 내는지 회귀
  테스트를 먼저 둔다.

### M4 — 스킨 등록·스킨 변수·렌더링 연결 (Priority Medium)

- 대상 REQ: REQ-CONT-005
- 작업: 기본 스킨 등록(board·page·poll), 스킨 변수 선언·저장(D6), 스킨 설정 화면 3개(게시판·페이지·설문 설정),
  방문자 렌더링의 `resolveSkin` 연결과 스킨 없음 대비.
- 파일: `packages/core/src/theme/*`, `packages/board/src/routes/*`, `packages/page/src/*`, `packages/poll/src/*`,
  관리자 스킨 화면(신규), `apps/web/server/api/routers/admin/poll.ts`(설문 스킨 설정 `config.set`, 직접 기록 제거는 M10 과 함께)

### M5 — 파일 설정의 실제 적용·파일 편집 (Priority High)

- 대상 REQ: REQ-CONT-017·018·019
- 작업: 업로드 판정(확장자·크기·개수·총용량, 관리자 면제, 안전 상한 유지), **미설정 = 지금 동작**(결정됨, D8 표)과 게터
  기본값·입력 검증 변경, 관리자 화면 표시값 변경, 이미지 처리 설정 연결(EXIF·회전 기본값 켜짐), 다운로드 정책(권한·외부
  링크·인라인·멀티미디어·색인), 파일 변경 기록, 파일 편집 화면(D8).
- 파일: `apps/web/app/api/files/upload/route.ts`, `apps/web/app/api/files/[id]/download/route.ts`,
  `apps/web/app/api/files/by-key/[key]/download/route.ts`, `packages/file/src/image-pipeline.ts`,
  `packages/file/src/storage/mime.ts`(안전 상한 유지 확인만), `packages/file/src/attachment.ts`,
  `packages/admin/src/settings.ts`(파일 설정 스키마·게터 기본값 `:275-308`), `apps/web/server/api/routers/admin/file.ts`,
  `apps/web/app/admin/files/settings/{FileSettingsForm.tsx,actions.ts}`, 파일 편집 화면(신규)
- 주의: 다운로드 라우트 2개에는 읽기 권한 검사(`can-read-attachment.ts`)가 있다. 새 판정은 그 뒤에 붙인다.
  `SPEC-LEGACY-PARITY-002` M4 가 같은 라우트에 포인트 차감을 붙이므로 두 SPEC 이 같은 파일을 동시에 고치지 않게
  순서를 정한다(A.2).

### M6 — 캡차 단일화·스팸필터 세부 필드·캡차 테스트 (Priority Medium)

- 대상 REQ: REQ-CONT-020·021
- 작업: 스팸필터 캡차 화면을 `security.captcha.*` 로 옮김(결정됨, D7), 기존 `captcha` 값의 이전 규칙(로그인·가입 대상과
  Turnstile 키만, 비어 있는 칸에만, 원래 행 보존)과 이전 결과 기록, 제공자 Turnstile 만, 대상 동작 5종(로그인·가입·비밀번호
  찾기·글 작성·댓글 작성, 기본 꺼짐) 선택·테마·크기·대상 기기·대상 사용자·빈도 필드와 다섯 경로의 적용(D7 검증 지점),
  공개 캡차 설정과 비밀번호 찾기·글쓰기·댓글 화면의 위젯, 두 화면이 쓰는 단일 저장 경로(감사 1행·시크릿 가림, D10), 차단 IP·
  금지어 여러 줄 일괄 등록·설명, 차단 대상 동작·사용자 메시지·IPv4/IPv6 대역·예외 IP, 캡차 테스트 화면.
- 파일: `apps/web/server/api/routers/admin/spamfilter.ts`, `apps/web/server/api/routers/admin/settings.ts`(`updateCaptcha`
  `:910-960` — 보안 설정 화면이 새 필드를 보이고 저장 경로를 공유하도록), `apps/web/app/admin/settings/security/*`,
  `apps/web/app/admin/settings/spamfilter/{captcha,ip,words,block}/*`, 캡차 테스트 화면(신규),
  `packages/admin/src/spamfilter/guard.ts`, `packages/spam/src/filter/spam-filter.ts`, `apps/web/lib/auth/config.ts`,
  `apps/web/lib/auth/actions.ts`(가입·비밀번호 찾기 요청 `:394`), `apps/web/server/api/routers/public/captcha.ts`,
  `apps/web/app/(auth)/password-reset/page.tsx`, `apps/web/server/api/routers/content/{document,comment}.ts`(작성 검증 — M2 와
  같은 파일이므로 M2 뒤), 글쓰기·댓글 입력 화면(`packages/board/src/routes/*` 또는 `packages/board/src/components/*`)
- 주의: `apps/web/lib/auth/config.ts` 는 002 M2·M6 도 고치고(2026-11-29 다른 세션이 작업 트리에서 수정 중),
  `routers/admin/settings.ts` 는 002 M1(완료, `b1ca8a0`)과 M7 이 고친다. 순서는 A.2.
  공용 헬퍼 `setSiteSetting`(`settings.ts:189-227`)은 고치지 않는다(D10).

### M7 — 문서·댓글 관리 동작 (Priority Medium)

- 대상 REQ: REQ-CONT-010·011·012·013·014
- 작업: 조회 수 증가와 옵션(D5, 문서 설정 저장 감사 1행), 문서 아이콘 세트 설정과 방문자 목록의 새 글·수정 글·비밀·첨부
  아이콘(rhymix-ts 기본 세트 1개 등록, 미선택 = 기본 세트), 문서 별칭 화면, 신고 수·신고 로그·신고 취소(D13, 댓글 임계치
  계산 맞춤), 검색 대상 선택·댓글 휴지통 필터·댓글 일괄 휴지통 이동, 작성자·IP 차단(`changeUserStatus` 경유, 관리자 글 IP
  포함), 파일·휴지통·설문 목록 검색·필터.
- 파일: `packages/board/src/routes/view-page.tsx`(또는 문서 보기 서버 경로), `packages/board/src/routes/index-page.tsx`(아이콘 —
  M2 의 목록 항목 뒤), 아이콘 세트 자산(신규), `packages/document/src/document.ts`,
  `packages/document/src/report.ts`(댓글 임계치 계산), `packages/comment/src/admin.ts`(일괄 휴지통 이동),
  `apps/web/server/api/routers/admin/{document,comment,moderation,trash,file,poll}.ts`,
  `apps/web/app/admin/documents/{config,declared}/*`, `apps/web/app/admin/comments/declared/*`, 별칭·신고 로그 화면(신규),
  `apps/web/app/admin/documents/DocumentTableClient.tsx`, `apps/web/app/admin/comments/CommentTableClient.tsx`,
  `apps/web/app/admin/files/FileManagementClient.tsx`, `apps/web/app/admin/polls/page.tsx`

### M8 — 분류·확장 변수 쓰기 경로, 모듈 분류·복사, 일괄 설정, 추가 설정 (Priority Medium)

- 대상 REQ: REQ-CONT-003·006·007(분류 화면·목록 필터)·008·009
- 작업: 분류·확장 변수 화면을 라우터 경유로 바꾸고 수정·순서 변경 UI 추가(D2), 모듈 분류 관리 화면, 모듈 복사(D11),
  게시판·페이지 목록의 선택·일괄 설정·검색(선택 100건 상한), 게시판 추가 설정(포함 게시판·일수·공지)과 목록 반영.
- 파일: `apps/web/app/admin/boards/[mid]/{categories,extra-keys}/page.tsx`, `apps/web/server/api/routers/admin/{category,content-extra-key,module}.ts`,
  `apps/web/app/admin/modules/page.tsx`, `apps/web/app/admin/pages/page.tsx`, 모듈 분류·모듈 복사·추가 설정 화면(신규),
  `packages/document/src/document.ts`(포함 게시판 목록)

### M9 — 휴지통 선택 일괄 처리·태그 구분자 (Priority Medium/Low)

- 대상 REQ: REQ-CONT-015·022
- 작업: 휴지통 선택 상태·일괄 복원·일괄 영구 삭제·부분 실패 보고(결정됨, D9), 태그 설정 화면과 태그 입력·저장 분리
  (결정됨 기본값 쉼표만, D14).
- 파일: `apps/web/app/admin/trash/TrashClient.tsx`, `apps/web/server/api/routers/admin/trash.ts`, `packages/document/src/trash.ts`,
  `apps/web/app/admin/tags/*`(설정 화면), `packages/board/src/components/TagInput.tsx`, 문서 저장 경로의 태그 파싱
  (`packages/document/src/document.ts` 또는 `packages/tag/src/*`)

### M10 — 감사 기록·가드·흡수 기준 런타임 검증·회귀 (Priority Medium — 기계적, 마지막)

- 대상 REQ: REQ-CONT-016·023·024·025
- 작업: `auditLogger` 대상 공급(D10, 002 와 공유 계약), 범위 프로시저의 작업당 1행 전환(D10 표 — 항목별 직접 기록 제거와
  대상 목록 공급), 이 SPEC 이 손댄 스팸필터 프로시저의 직접 기록 제거, `admin.module.bulk` 선택 상한, 사이드바 콘텐츠 그룹
  안 링크 추가(그룹 순서 불변), 새 관리자 표면 전부의 가드 요청 테스트, 흡수 기준 016a~e 의 프로덕션 모드 런타임 검증,
  보존 대상 회귀 확인.
- 파일: `apps/web/server/api/trpc.ts`, 대상 형식 공용 함수(002 가 먼저 만들었으면 재사용),
  `packages/document/src/admin.ts`(`:289` 항목별 기록), `packages/comment/src/admin.ts`(`:186`), `packages/file/src/admin.ts`(`:556`),
  `apps/web/server/api/routers/admin/{document,comment,file,module,poll,spamfilter,trash}.ts`(`module.ts:283`, `poll.ts:130,185,215,280`,
  `spamfilter.ts:91,145,180,241,276`), `apps/web/components/admin/AdminSidebar.tsx`(그룹 안 링크만), 가드 테스트 파일들
- 주의: 일괄 처리 함수의 반환값(`adminLogIds`)을 쓰는 곳이 있으면 함께 고친다. 항목별 행이 사라지는 것은 사용자 결정에
  따른 의도된 변경이다(REQ-CONT-025).
- 런타임 검증 절차는 acceptance.md 머리말의 "프로덕션 모드 서버" 절을 따른다. 개발 서버로 얻은 결과는 016a~e 의 증거로
  쓰지 않는다.

## A.2 의존 관계와 실행 순서

- M1 → 나머지 전부(스키마 선행). M2 → M8(일괄 설정은 개별 설정 저장 규칙을 재사용). M3 은 M2 와 독립이지만 둘 다
  방문자 목록 경로를 건드리므로 순차로 한다. M5 → M6 순서로 한다(둘 다 002 와 공유하는 파일을 건드려 동시에 하지 않는다).
- **002 와의 순서** (002 M1 은 `b1ca8a0` 으로 main 에 들어갔다):
  - 이 SPEC 의 M1 은 002 M1 뒤에 시작한다(충족).
  - M5(다운로드 라우트 2개)는 002 M4 와 같은 파일을 고친다. 002 M4 가 main 에 들어간 뒤 시작하거나, 002 M4 가 아직이면
    오케스트레이터가 어느 쪽을 먼저 할지 정한다. 같은 시점에 두 세션이 이 파일을 고치지 않는다.
  - M6 은 `apps/web/lib/auth/config.ts`(002 M2·M6)와 `routers/admin/settings.ts`(002 M7)를 고친다. M6 은 002 M6·M7 이 main 에
    들어간 뒤 시작한다. 2026-11-29 현재 다른 세션이 002 M2 로 `config.ts`·`packages/auth/src/login.ts` 등을 작업 트리에서
    고치고 있다.
  - `trpc.ts` 의 대상 공급(D10)은 002 M8 과 같은 일이다. 먼저 실행되는 SPEC 이 만들고 나중 SPEC 은 재사용한다. 이 SPEC 의
    M10 착수 때 002 M8 이 main 에 있는지 확인한다.
  - 공용 헬퍼 `setSiteSetting` 의 직접 기록 정리는 이 SPEC 이 하지 않는다(D10). 002 가 정리하면 이 SPEC 의 테스트 기대값은
    바뀌지 않는다(이 SPEC 의 저장은 헬퍼를 쓰지 않는다).
- M10 은 마지막. REQ-CONT-023·025 는 각 마일스톤이 새 표면을 만들 때 함께 지키고, M10 에서 전체를 확인한다.

## A.3 영향 파일 (예상)

신규: 마이그레이션 1~3개, 게시판 설정·페이지 설정 저장 프로시저, 모듈 분류·모듈 복사·게시판 추가 설정·스킨 설정·
파일 편집·문서 별칭·신고 로그·캡차 테스트·태그 설정 화면, 파일 변경 기록 저장, 캡차 단일 저장 경로, 게시판 쓰기 규칙
함수(D15), 문서 아이콘 세트, 테스트 파일(acceptance.md 참조).

수정: `schema.prisma`, `packages/board/src/{config,on-install,permissions}.ts`, `packages/board/src/routes/*`,
`packages/board/src/components/TagInput.tsx`, `packages/document/src/{document,trash,admin,report}.ts`,
`packages/comment/src/{admin,service}.ts`, `apps/web/server/api/routers/content/{document,comment}.ts`,
`apps/web/components/admin/DeleteModuleButton.tsx`, `apps/web/app/(auth)/password-reset/page.tsx`, `packages/file/src/{image-pipeline,attachment,admin}.ts`, `packages/core/src/theme/*`,
`packages/page/src/*`, `packages/admin/src/settings.ts`, `packages/admin/src/spamfilter/guard.ts`, `apps/web/server/api/trpc.ts`,
`apps/web/server/api/routers/admin/{module,category,content-extra-key,document,comment,moderation,trash,file,poll,spamfilter,settings,index}.ts`,
`apps/web/app/api/files/{upload,[id]/download,by-key/[key]/download}/route.ts`, `apps/web/lib/auth/{config,actions}.ts`,
`apps/web/server/api/routers/public/captcha.ts`, `apps/web/app/[mid]/page.tsx`,
`apps/web/app/admin/{modules,pages,boards,documents,comments,files,polls,trash,tags,settings/spamfilter,settings/security}/**`,
`apps/web/components/admin/AdminSidebar.tsx`(그룹 안 링크).

## A.4 PRESERVE — 건드리지 않을 것

- `AdminSidebar.tsx` 의 그룹 순서·소속(REQ-LGP-004). 새 화면은 콘텐츠 그룹 안 링크로만 잇는다.
- rhymix-ts 고유 기능(REQ-CONT-024): URL 차단 목록, 스팸 검토 큐, 게시판별 피드 설정, 위젯 진입, 인덱스 모듈 삭제 보호,
  하드코딩 업로드 상한, 업로드 바이러스 검사, 기존 문서 설정(`allowGuestWrite`·`pageSize`·`sortOrder`), 설문 설정
  (`allowGuestVote`·`duplicateVotePolicy`), 태그 설정의 `cloudDisplayCount`·`sortBy`, 파일 기타 설정
  (`thumbnailGenerationStrategy`·`storagePathStrategy`), 첨부 읽기 권한 검사(`can-read-attachment.ts`).
- 보안 설정 화면의 캡차 저장 연결(`2f30dc7`)이 주는 동작(로그인·가입 캡차 적용)과 그 테스트
  (`apps/web/app/admin/settings/security/actions.test.ts`). 저장 경로는 D7·D10 에 따라 바뀌므로 테스트의 감사 기록 기대값은
  바뀔 수 있다.
- 공용 헬퍼 `setSiteSetting`(`routers/admin/settings.ts:189-227`)과 그것을 쓰는 002 소관 프로시저.
- `SPEC-CONTENT-PARITY-001` 이 만든 화면·동작(사이드바·휴지통·문서·댓글·파일 목록·모듈 편집 링크·알림·메일 로그).
- `SPEC-CONTENT-PARITY-001` 디렉터리 자체(정정은 sync 단계, spec.md §2.6).
- 002 소관 파일의 002 변경분: `packages/point/src/*`, 포인트 화면, 다운로드 라우트의 포인트 차감 부분, `packages/auth/src/*`,
  `apps/web/app/admin/members/**`, `routers/admin/user.ts`, `lib/auth/admin-actions.ts`.
- 다른 SPEC 디렉터리, `.moai/state/`, `.moai/reports/legacy-admin-map/`.
- 롤아웃 때 보관 키로 옮긴 파일 설정 이전 값과 원래 `captcha` 행(지우지 않음, D7·D8).

## A.5 위험

| 위험 | 영향 | 대응 |
|---|---|---|
| 공지 제외 의미 정리(D4)로 공지 화면이 바뀜 | 기존 true 게시판에서 공지가 위 영역에 나타남 | 사용자 결정으로 수용. 이전 전 true 행 수·id 기록, 기존 false 행은 화면 유지, AC-CONT-002 의 공지 케이스 |
| 권한 판정 공용 경로 변경(M3) | 방문자 접근 차단·노출 사고 | 기존 그룹 배열 저장값의 판정 결과 회귀 테스트를 먼저 두고, 읽기 호환 유지(D12) |
| 업로드 판정 추가(M5)로 지금 올라가던 파일이 거부됨 | 글쓰기 실패 | 미설정 = 지금 동작(결정됨, D8 표), 롤아웃 전 저장값 보관, AC-CONT-017 미설정 케이스 |
| EXIF 토글로 개인정보 노출 | 위치 정보 유출 | 기본값 켜짐(지금 동작 유지), 토글을 끌 때만 유지 |
| 캡차 키 이전(D7)으로 로그인 캡차 동작 변화 | 로그인 실패·우회 | 보안 설정 값 우선, 빈 칸만 이전, 이전 결과 기록, AC-CONT-020 로그인 케이스 |
| `trpc.ts` 공용 미들웨어 수정 | 모든 관리자 mutation 의 감사 기록 변화 | 대상을 공급하지 않는 프로시저의 행이 그대로인지 회귀 테스트 |
| 일괄 처리 감사 기록을 1행으로 합침 | 항목별 기록을 보던 화면·조회의 변화 | 사용자 결정. 대상 목록과 `diff` 의 항목별 세부로 같은 정보를 남긴다. 대상 열 색인 크기 때문에 선택 100건 상한 유지 |
| robots 값 저장(D1-6) | 저장한 게시판이 전역 noindex 와 다르게 색인됨 | 미저장 = 전역값, 화면에 "사이트 기본값 따름" 상태를 둔다 |
| 002 와 같은 파일 동시 수정 | 병합 충돌·덮어쓰기 | A.2 순서. 다운로드 라우트·`lib/auth/config.ts`·`routers/admin/settings.ts`·`trpc.ts` 는 순차 |
| 개발 서버 하이드레이션 실패 재발 | 흡수 기준 검증 불가 | 프로덕션 모드 서버로 검증(acceptance.md 머리말). 그래도 실패하면 오케스트레이터에 막힘 보고 |
| 런타임 실측이 남긴 글 6건(`RT-A1`~`RT-A6`) | 016 검증 데이터와 섞임 | 결정됨(2026-11-29 사용자): M1 착수 시 지운다(M1 "착수 시 정리"). 지우기 전 목록·연관 행 수, 지운 행 수를 progress.md 에 남긴다 |
| 게시판 쓰기 규칙 적용(D15) | 지금 되던 글쓰기·수정·삭제가 거부됨 | 열 기본값이 지금 동작과 같고(상담·익명 꺼짐, 허용 상태 3종, 보호 0), 인라인 데이터 URL 상한은 미저장 = 제한 없음. 길이 제한 1MB·128KB 는 롤아웃 전 내용 최대 길이 측정으로 확인. 규칙은 한 관문 함수에 두고 호출자 전부를 센다 |
| 특수 문자 정리 기본 켜짐·댓글 시 글 갱신 기본 꺼짐(D15) | 새 글의 RLO·한글 채움 문자가 지워짐, 댓글이 글의 마지막 수정 시각을 더 바꾸지 않음 | 레거시 기본 동작과 같다(spec.md §4 작성 결정). 둘 다 게시판 설정으로 되돌릴 수 있다. M1 착수 전 댓글 시 `lastUpdate` 변화를 실측해 기록 |
| mid 변경(D15-6) | 옛 주소 링크가 끊김 | 메뉴 항목 주소는 같은 트랜잭션에서 바꾼다. 메뉴 밖의 옛 링크(외부 북마크)는 레거시와 같이 끊긴다 — 옛 URL 호환은 010 소관 |
| 캡차 대상 3종 추가(D7) | 비밀번호 찾기·글·댓글 작성이 막힘 | 대상마다 기본 꺼짐(사용자 결정), 옛 `captcha` 행의 대상은 옮기지 않음 |
| WSL2 전체 테스트 경합 | 거짓 실패 | 범위 테스트 우선, vitest 는 저장소 루트에서, 무거운 실행은 한 세션만 |

## A.6 검증 실행 규칙

- vitest 는 저장소 루트에서 경로를 지정해 실행한다(예: `pnpm vitest run packages/document/src`).
- 타입 확인: `pnpm --filter web exec tsc --noEmit`, 패키지별 `tsc --noEmit`.
- 화면 확인은 acceptance.md 머리말의 프로덕션 모드 절차를 따른다. 관리자 `admin` / `Admin1234!`.

## A.7 교차 SPEC 인계

이 SPEC 이 하지 않고 다른 영역 SPEC 이 받아야 하는 항목이다. 받는 SPEC 을 작성할 때 이 목록을 범위에 옮긴다.

| 받는 SPEC | 항목 | 출처 act·필드 |
|---|---|---|
| `SPEC-LEGACY-PARITY-002` | 다운로드 포인트 차감·포인트 부족 시 거부, 게시판별 포인트 화면. 공용 헬퍼 `setSiteSetting` 의 직접 감사 기록 정리(이 SPEC 은 손대지 않음) | `dispFileAdminDownloadConfig`(포인트), 002 REQ-MEMB-012·013·015·023 |
| `SPEC-LEGACY-PARITY-006` | 페이지 내용 수정·삭제, 모듈 정보·모듈 설정 등 나머지 모듈 act, 레이아웃·위젯 | `dispPageAdminContentModify`·`dispPageAdminDelete`·`dispModuleAdminInfo`·`dispModuleAdminModuleSetup` 등 (000 v0.3.0 기준 006 = 37 act) |
| `SPEC-LEGACY-PARITY-007` | 게시판 관리자 메일, 신고·삭제 시 작성자 통지 | `admin_mail`, `message_content`, `send_message` |
| `SPEC-LEGACY-PARITY-009` | 방문자 화면 act 자체의 parity(화면 구성·필드)와 하단 목록 설정. **003 이 고친 방문자 경로(목록 정렬·공지·검색 결과 수·목록 항목·머리·꼬리 텍스트·메타데이터·글 아이콘, 포함 게시판, 접근 권한·상담 모드 판정, 익명 표시, 쓰기 입력 정리·길이·상태 제한, 수정·삭제 보호, 댓글 자리 남김·글 갱신, 조회 수, 신고 중복 판정, 태그 분리, 업로드·다운로드 판정, 캡차 요구 — 로그인·가입·비밀번호 찾기·글·댓글)는 009 가 다시 소유하지 않는다** — 009 는 이 동작을 대응 있음 근거로 인용한다 | 방문자 `disp*` act, `use_bottom_list`, `skip_bottom_list_days`, `skip_bottom_list_for_olddoc`, `skip_bottom_list_for_robot` |
| `SPEC-LEGACY-PARITY-005` | 사이트 도메인 선택 | `domain_srl` |
