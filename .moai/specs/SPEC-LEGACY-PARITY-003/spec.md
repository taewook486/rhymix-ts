---
id: SPEC-LEGACY-PARITY-003
title: "콘텐츠 영역 레거시 parity — 게시판·페이지 설정, 분류·확장 변수, 문서·신고·휴지통, 파일·스팸필터·태그 격차 해소"
version: "0.3.0"
status: draft
created: 2026-11-28
updated: 2026-11-29
author: MoAI
priority: P1
phase: "Phase 15 — 레거시 parity 003"
module: "apps/web/app/admin/{modules,boards,pages,documents,comments,files,polls,trash,tags,settings/spamfilter,settings/security}, apps/web/app/[mid], apps/web/app/api/files, apps/web/app/(auth)/password-reset, apps/web/components/admin, apps/web/server/api/routers/admin, apps/web/server/api/routers/content, apps/web/server/api/routers/public, apps/web/server/api/trpc.ts, apps/web/lib/auth, packages/board, packages/document, packages/comment, packages/file, packages/tag, packages/page, packages/poll, packages/core, packages/admin, packages/spam, packages/db/prisma"
lifecycle: spec-anchored
tier: L
tags: "legacy-parity, admin, content, board, document, file, spamfilter, trash"
related_specs: [SPEC-LEGACY-PARITY-000, SPEC-LEGACY-PARITY-002, SPEC-CONTENT-PARITY-001, SPEC-BOARD-CRUD-001, SPEC-ADMIN-MENU-PARITY-001]
---

# SPEC-LEGACY-PARITY-003 — 콘텐츠 영역 (게시판·페이지·문서·댓글·파일·설문·휴지통·스팸필터·태그 관리자 화면)

> 레거시 parity 시리즈의 세 번째 영역 SPEC. 공통 규약은 `SPEC-LEGACY-PARITY-000` v0.3.0 을 따른다.
> 판정 대상은 판정표 `.moai/reports/legacy-parity-verdicts/lgp-003-content.md` 의 관리자 act 45개다.
> 이 SPEC 이 직접 재확인한 코드 사실은 `research.md`, 데이터 모델·쓰기 경로 결정은 `design.md` 에 있다.
> 이 SPEC 은 `SPEC-CONTENT-PARITY-001`(in-progress)을 흡수한다(REQ-LGP-006).

## HISTORY

- 2026-11-29 (v0.3.0): plan-audit 2회차(PASS 0.89, `.moai/reports/plan-audit/SPEC-LEGACY-PARITY-003-iter2.md`)는 §4
  "결정 대기"가 모두 제외될 때만 유효한 조건부 통과였다. 사용자가 그 일부를 범위에 넣기로 해 SPEC 을 개정했다.
  요구사항은 25건 그대로이고 기존 요구를 넓혔다. 수용 기준도 29건 그대로이고 기존 기준 안에 사례를 더했다.
  - 사용자 결정(`README.md` § 사용자 결정 (2026-11-29, 2차)): 게시판 설정 `board_name`·`list`·`anonymous_name`·
    `anonymous_except_admin`·`filter_specialchars`·`inline_data_url_limit`·`comment_delete_message`·`update_order_on_comment`·
    `protect_*_limit`·`protect_admin_content_*`·`protect_document_regdate*`·`protect_comment_regdate*` 는 저장·화면·실제 동작까지
    포함한다(REQ-CONT-001·002). 캡차 대상 동작 비밀번호 찾기·글 작성·댓글 작성을 포함하고 각각 기본 꺼짐이다
    (REQ-CONT-020). 파일 설정의 외부 미디어 도구 필드(`ffmpeg_*`·`ffprobe_command`·`magick_*`·`max_video_*`·`video_*`·
    `image_always_reencode`·`image_autoconv[gif2mp4]`)와 `download_short_url` 은 의도적 제외다(§4). 런타임 실측 잔여 글
    `RT-A1`~`RT-A6` 은 run 착수 때 지운다(`plan.md` M1).
  - moai 기본값 결정(`README.md` § moai 기본값 결정 (2026-11-29, 2차), 사용자가 moai 에 맡김): 게시판 삭제 확인의 글 수
    표시 포함(REQ-CONT-003). 문서 `icons` 는 레거시 소스에서 표시 전용 설정(글 목록 제목 옆 새 글·수정 글·비밀 글·첨부
    아이콘 세트 선택)임을 확인해 포함(REQ-CONT-010). `admin_scopes[]`(게시판 관리자의 권한 범위 — 문서 관리·댓글 관리·
    모듈 설정 변경), `will_publish`(댓글 발행·발행 중지 — 대기 상태와 댓글 승인 체계에 묶임), `search_division`(MySQL 검색
    구간 분할)은 제외(§4). 근거는 `research.md` §2.17.
  - 작성 결정(§4): REQ-CONT-001 화면에 이미 있던 게시판 기능 필드(상담·익명·허용 상태·글·댓글 길이 제한·수정·삭제 보호
    임계값)도 지금은 저장 열만 있고 읽는 코드가 없다(`research.md` §2.16). 포함 결정이 난 필드가 이 필드들에 기대고
    (익명 이름은 익명 모드에, 보호 개수는 보호 규칙에), §2.2 #26·#27 과 같은 동작 기준 판정을 따라 함께 동작에 잇는다.
    새 필드의 미저장 기본값은 레거시 기본값을 쓰되, 지금 받아들이는 입력을 거부하게 되는 값(인라인 데이터 URL 상한)은
    미저장 = 제한 없음으로 둔다.
  - plan-audit 2회차 선택 정리: N1(`research.md` §2.10 의 스키마 줄 번호), N2(업로드 상한 규칙을 §4 작성 결정으로 옮기고
    REQ-CONT-024·REQ-LGP-005 근거), N3(`design.md` D10 의 헬퍼 서술), N4(REQ-CONT-025 대상 형식에 차단 IP·금지어 삭제 추가),
    N5(REQ-CONT-017 표기를 복합으로), N6(AC-CONT-017 의 대상 글·파일 크기·초과 이미지 동작을 Given 에 고정), N7(§5 의 실패
    수단 서술), N8(frontmatter `module`), N11(분할 사유 서술 완화). N9·N10 은 처리할 것이 없거나 이번 결정으로 해소됐다.
  - §4 "결정 대기" 절을 없앴다. 남은 항목은 모두 요구사항에 들어갔거나 사유와 함께 제외됐다.
- 2026-11-29 (v0.2.0): plan-audit 1회차(FAIL 0.79, `.moai/reports/plan-audit/SPEC-LEGACY-PARITY-003-iter1.md`)
  지적과 2026-11-29 사용자 결정을 반영했다. 코드 사실은 HEAD `b1ca8a0`(002 M1 반영 후)에서 다시 확인했다.
  - 사용자 결정 반영(`README.md` § 사용자 결정 (2026-11-29)): 공지 제외는 레거시 의미로 정하고 기존 행을 옮긴다(D4).
    캡차는 `security.captcha.*` 하나로 모으고 제공자는 Turnstile 만 둔다(D7). 업로드 설정은 저장값이 없을 때 지금
    동작과 같고 관리자가 값을 바꾼 뒤에만 제한이 생긴다(D8, EXIF 제거 기본 켜짐). 태그 구분자 기본값은 쉼표만이다(D14).
    일괄 관리 작업은 감사 기록을 작업당 정확히 1행 남기고 그 행에 대상 목록을 담는다(REQ-CONT-025). 모듈 분류 삭제 시
    미분류(D3)·휴지통 일괄 부분 성공(D9)·모듈 복사 원자 처리(D11)는 moai 기본값 결정으로 기록했다.
  - 영역 재배정: `SPEC-LEGACY-PARITY-000` 을 v0.3.0 으로 먼저 개정해 page 6 · module 2 · tag 1 = 9 act 를 006 에서 003 으로
    옮겼다. §2.5 는 개정된 000 을 인용한다(D-S4).
  - D-B1: 직접 감사 기록 위치를 전부 조사했다(`research.md` §2.8). 문서·댓글·파일 일괄 처리는 항목마다 1행을 쓰고,
    `module.bulk`·설문 4개 프로시저·문서 설정·스팸필터는 직접 기록과 `auditLogger` 로 2행 이상을 쓴다. 이 프로시저들을
    REQ-CONT-025 범위에 명시하고 plan·design 파일 목록에 넣었다. 흡수 기준의 "AdminLog 1행"은 이제 REQ-CONT-025 에서
    나온 조건이며 작성 시점 코드로는 실패한다(§5).
  - D-B2: AC-CONT-017 의 개수 거부와 총용량 거부를 서로 다른 글과 크기로 나눴다.
  - D-B3: REQ-CONT-002 에 robots 우선순위를 정했다(인스턴스에 저장한 값이 있으면 그 값이 전역 `noindex` 를 대신하고,
    없으면 전역값을 따른다). AC-CONT-002 는 지금 응답에 없는 `content` 값을 찾는다.
  - D-B4: 업로드 기본값의 거짓 서술("지금 허용 범위를 좁히지 않는 값")을 고쳤다. 기존 게터 기본값(확장자 5종·10MB·
    10개·1920×1080)은 지금 업로드보다 좁다. 기본값을 "미설정 = 지금 동작"으로 다시 정했다(`design.md` D8).
  - D-S1: 판정표 비고의 남은 레거시 필드를 처리했다. 캡차 대상 동작은 REQ-CONT-020 에 넣었고(로그인·가입), 댓글 일괄
    처리의 휴지통 이동은 REQ-CONT-013 에 넣었다. 화면 상태 필드(`active`·`is_all`·`origin_module`·`type`)는 §4 에 대응 관계와
    함께 적었다. 기능 필드 가운데 근거 없이 범위 밖에 둔 것(`list`·`board_name`·캡차 대상 중 비밀번호 찾기·글·댓글, 기존
    §4 세부 필드)은 §4 "결정 대기"로 옮겼다 — 사용자 결정 전이다.
  - D-S2: §4 의 009 경계를 "방문자 화면 act 자체는 009, 이 SPEC 의 설정 적용으로 바뀌는 방문자 경로는 003"으로 좁혔다.
  - D-S3: `routers/admin/settings.ts` 를 M6 파일에 넣고 002 M7 과의 순서를 정했다(`plan.md` A.2).
  - D-S5: 작성자·IP 차단은 레거시와 같게 관리자 글의 IP 도 넣는다고 명시했다(REQ-CONT-013).
  - 기타: GEARS 표기를 구조에 맞췄다(REQ-003·012·013·022 → 복합). REQ-CONT-016 에서 검증 방법을 뺐다. 흡수 하위 기준을
    016a~e 5건으로 합치고 영구 삭제 감사 대상(옛 016h)은 AC-CONT-025 로 옮겼다. D13 의 재신고 판정을 확인했다
    (`packages/document/src/report.ts:60-66`). 인용 줄 번호·하드코딩 id·시간창 SQL·약한 grep 을 고쳤다.
  - 새로 확인한 사실: 보안 설정 화면의 캡차 저장은 키마다 감사 행을 직접 쓰고 그 `diff` 에 시크릿 값이 그대로 들어간다고
    읽힌다(코드 읽기, `research.md` §2.12). D7 의 저장 경로 교체가 이를 없앤다.
- 2026-11-29 (v0.1.1): 나머지 산출물(plan·acceptance·design·research·progress)을 작성하고 본문 코드 사실을 HEAD
  `6b929c2` 에서 다시 확인했다.
  - `SPEC-CONTENT-PARITY-001` PASS-WITH-DEBT 7건의 런타임 확인이 "7건 모두 미확인"으로 끝났다
    (`.moai/state/collab/content-parity-001-runtime.md`, 개발 서버 하이드레이션 실패). REQ-CONT-016 과 §6 에 반영하고,
    검증을 프로덕션 모드 서버(`next build` → `next start`)로 하도록 고쳤다.
  - 사실과 달랐던 서술 3건을 고쳤다. ① 공지 제외 값은 이미 목록이 읽는다(`packages/document/src/document.ts:824`).
    다만 의미가 레거시와 반대 방향이라 REQ-CONT-002 를 "켜짐 = 공지 영역에만, 꺼짐 = 일반 목록에도"로 다시 쓰고
    값 대응을 `design.md` D4 로 넘겼다. ② 영구 삭제의 감사 기록은 tRPC 경로(`admin.trash.purge/empty`,
    `admin.document.deleteTemp`)에서 `auditLogger` 가 이미 남긴다. 남은 격차는 대상 열이다(REQ-CONT-016).
    ③ 레거시 신고 취소 함수 위치는 `document.admin.controller.php:107-130` 이다(104 아님).
  - 새로 확인한 사실 4건을 넣었다(`research.md` §2.6~§2.9): 보안 설정 화면의 캡차 저장이 2026-11-28 `2f30dc7` 로
    `security.captcha.*` 에 연결되어 캡차 화면이 두 개, 저장소가 두 개가 됐다. 스팸필터 라우터는 mutation 마다
    AdminLog 를 직접 써서 `auditLogger` 와 합쳐 2건을 남긴다. 이미지 업로드는 EXIF 제거·자동 회전을 설정 없이
    항상 한다(`packages/file/src/image-pipeline.ts:58-59`). 페이지 인스턴스는 메타데이터를 내지 않는다.
  - 레거시 기본값(EXIF 유지)과 다른 rhymix-ts 동작(EXIF 제거)을 기본값으로 지키는 의도적 차이를 §4 에 더했다.
- 2026-11-28 (v0.1.0): 최초 작성.
  - 판정표 45행을 확정했다. 판정표 초안의 집계(대응 있음 23 · 격차 18 · 의도적 제외 후보 4)에서 세 가지를
    바꿨다. ① 의도적 제외 후보 4건(에디터 2 · 페이지 추가 설정 · 휴지통 항목 보기)은 2026-11-28 사용자 결정
    A·B 로 **의도적 제외** 확정. ② 모바일 스킨 화면 2건(`dispBoardAdminMobileSkinInfo`·`dispPageAdminMobileSkinInfo`)은
    사용자 결정 C(반응형 한 벌 유지, 모바일 스킨 체계를 들이지 않음)를 적용해 격차 → **의도적 제외**.
    ③ 파일 업로드·다운로드 설정 2건(`dispFileAdminUploadConfig`·`dispFileAdminDownloadConfig`)은 저장된 설정을
    업로드·다운로드 경로가 전혀 읽지 않는다는 사실을 재확인해(`research.md` §2.1) 대응 있음 → **격차**.
    결과: 대응 있음 21 · 격차 18 · 의도적 제외 6 = 45.
  - 판정표 §5 의 정정 4건을 반영했다: 확장 변수·분류 **수정** UI 없음(라우터 `update` 만 있고 화면 호출처 0),
    휴지통에 선택 일괄 처리 없음, 파일 설정의 `target_actions` 는 레거시 파일 모듈 필드가 아님(스팸필터 캡차 필드).
  - 판정표에 없던 사실 5건을 추가로 확인했다(`research.md` §2): 파일 설정 미적용, 스팸필터 캡차 설정과 실제
    로그인·가입이 쓰는 캡차 설정이 서로 다른 저장소, 태그 구분자 설정의 백엔드(`settings.updateTags`)는 있으나 화면과
    소비처가 없음, 문서 조회 수가 한 번도 증가하지 않음, 모듈 스킨을 렌더링이 읽지 않음(`resolveSkin` 호출처 0).
  - 요구사항 25건(REQ-CONT-001~025). 판정 대상 act 와 영역 귀속의 불일치(§2.5)를 기록했다.

## 1. Why

콘텐츠 영역은 `SPEC-CONTENT-PARITY-001` 이 사이드바·휴지통·문서·댓글·파일 목록·모듈 편집 링크·알림·메일 로그를
맞췄다. 그러나 레거시 2.1.41 기준으로 다시 대조하면 운영자가 게시판 하나를 제대로 설정할 수 없다.

1. **게시판 기본 설정을 바꿀 길이 없다.** `Board` 모델에는 `listCount`·`pageCount`·`orderTarget`·`exceptNotice`·
   `consultation`·`useAnonymous` 등 열이 있지만(`schema.prisma` `model Board`), `prisma.board.update` 를 부르는 곳은
   피드 설정·권한 화면 두 곳뿐이다. 모듈 편집 폼은 제목·브라우저 제목·설명 세 필드만 보낸다.
2. **화면은 있는데 저장이 아무 효과가 없는 설정이 있다.** 파일 업로드·다운로드·기타 설정은 저장되지만 업로드
   경로는 하드코딩된 한도(`packages/file/src/storage/mime.ts:88-97`)만 보고, 저장값을 읽는 코드는 설정 라우터뿐이다.
   게시판의 상담·익명·허용 상태·길이 제한·보호 임계값 열도 설치 시드 말고는 읽는 코드가 없다(`research.md` §2.16).
   캡차는 화면이 둘이다. 보안 설정 화면은 로그인·가입이 읽는 `security.captcha.*` 에 쓰지만, 스팸필터 캡차 화면은
   아무도 읽지 않는 `captcha` 키에 쓴다.
3. **라우터는 있는데 화면이 없는 기능이 있다.** 분류·확장 변수 수정(`admin.category.update`,
   `admin.contentExtraKey.update`), 문서 별칭(`admin.document.listAliases/setAlias`), 태그 구분자
   (`admin.settings.updateTags`)가 그렇다. 분류·확장 변수의 추가·삭제는 화면 안 Server Action 이 Prisma 를 직접
   쓴다(라우터 우회, 감사 기록 없음).

## 2. What

### 2.1 범위

- 판정 대상: 판정표 `lgp-003-content.md` 의 관리자 act 45개(콘텐츠 수집 그룹 34 + 보충 10 + 태그 1).
- 구현 대상: 격차 18건, 그리고 대응 있음 행 가운데 판정표 비고가 적은 세부 누락. 세부 누락 가운데 범위 밖에 두는
  것은 모두 §4 에 사유와 함께 둔다(사용자 결정·moai 기본값 결정·레거시 결함·화면 상태 필드·다른 영역 소관). v0.2.0 의
  "결정 대기" 항목은 v0.3.0 에서 전부 결정되어 포함 또는 제외로 정리됐다.
- 선행 SPEC 처리: `SPEC-CONTENT-PARITY-001`(in-progress)을 **흡수**한다. 그 SPEC 의 PASS-WITH-DEBT 수용 기준
  7건과 잔여 항목을 REQ-CONT-016 으로 옮긴다. 이 SPEC 이 completed 가 되면 그 SPEC 을 `superseded` 로 바꾼다
  (REQ-LGP-006). 그 SPEC 의 기록 오류는 이 SPEC 에서 고치지 않고 §2.6 에 목록으로 남겨 sync 단계에 넘긴다.

### 2.2 판정 — 45개 act 전건 (REQ-LGP-003)

근거 파일은 모두 `.moai/reports/legacy-admin-map/pages/` 아래에 있다. 판정 원본 행은 `lgp-003-content.md` §1 의
같은 act 행이며, §5 정정이 우선한다. 판정을 바꾼 행은 굵게 적었다.

| # | 레거시 act | 근거 파일 | 최종 판정 | 이 SPEC 의 처리 |
|---|---|---|---|---|
| 1 | `dispBoardAdminContent` | `dispBoardAdminContent-1aflwat.json` | 격차 | REQ-CONT-003 (일괄 설정·검색) |
| 2 | `dispBoardAdminBoardInfo` | `dispBoardAdminBoardInfo-1w21m54.json` | 격차 | REQ-CONT-001·002 |
| 3 | `dispBoardAdminInsertBoard` | `dispBoardAdminInsertBoard-1fhenrl.json` | 대응 있음 | 생성 폼(mid·이름) 존재. 수정 필드는 #2 |
| 4 | `dispBoardAdminDeleteBoard` | `dispBoardAdminDeleteBoard-1jgtp5r.json` | 대응 있음 | 삭제 확인·인덱스 모듈 보호 존재. 글 수 표시 REQ-CONT-003 |
| 5 | `dispBoardAdminCategoryInfo` | `dispBoardAdminCategoryInfo-1fb73sq.json` | 대응 있음 | 수정 UI·분류 표시 옵션 REQ-CONT-009 |
| 6 | `dispBoardAdminExtraVars` | `dispBoardAdminExtraVars-1v4y1hc.json` | 대응 있음 | 수정·순서 변경 UI REQ-CONT-009 |
| 7 | `dispBoardAdminGrantInfo` | `dispBoardAdminGrantInfo-fiqnta.json` | 대응 있음 | 접근·관리 항목, 단계 선택, 게시판 관리자 REQ-CONT-004. 관리자 범위 `admin_scopes[]` 는 §4 제외 |
| 8 | `dispBoardAdminSkinInfo` | `dispBoardAdminSkinInfo-1x4wp4p.json` | 격차 | REQ-CONT-005 |
| 9 | `dispBoardAdminMobileSkinInfo` | `dispBoardAdminMobileSkinInfo-15ig81n.json` | **의도적 제외** | 사유: 2026-11-28 사용자 결정 C — 반응형 한 벌 유지, 모바일 스킨 체계를 들이지 않는다. 이 화면이 결정 C 범위임은 2026-11-29 README 에 기록(`README.md` § 사용자 결정 (2026-11-29)) |
| 10 | `dispBoardAdminBoardAdditionSetup` | `dispBoardAdminBoardAdditionSetup-1nr41qh.json` | 격차 | REQ-CONT-006 |
| 11 | `dispCommentAdminList` | `dispCommentAdminList-24m8yi.json` | 대응 있음 | 검색 대상·작성자/IP 차단·휴지통 필터 REQ-CONT-013. 발행·발행 중지 `will_publish` 는 §4 제외 |
| 12 | `dispCommentAdminDeclared` | `dispCommentAdminDeclared-16cef2e.json` | 대응 있음 | 신고 취소·신고 수 REQ-CONT-012 |
| 13 | `dispCommentAdminDeclaredLogByCommentSrl` | `dispCommentAdminDeclaredLogByCommentSrl-z5yhf.json` | 격차 | REQ-CONT-012 |
| 14 | `dispDocumentAdminList` | `dispDocumentAdminList-1nfy2rd.json` | 대응 있음 | 검색 대상·작성자/IP 차단 REQ-CONT-013 |
| 15 | `dispDocumentAdminConfig` | `dispDocumentAdminConfig-hf4g6i.json` | 격차 | REQ-CONT-010 (조회 수 옵션·아이콘 세트). `search_division` 은 §4 제외 |
| 16 | `dispDocumentAdminDeclared` | `dispDocumentAdminDeclared-1vfuw2q.json` | 대응 있음 | 선택 일괄 처리·신고 취소 REQ-CONT-012 |
| 17 | `dispDocumentAdminAlias` | `dispDocumentAdminAlias-1fkritz.json` | 격차 | REQ-CONT-011 |
| 18 | `dispDocumentAdminDeclaredLogByDocumentSrl` | `dispDocumentAdminDeclaredLogByDocumentSrl-1tdq51u.json` | 격차 | REQ-CONT-012 |
| 19 | `dispDocumentAdminTrashList` | `dispDocumentAdminTrashList-17al4jy.json` | 대응 있음 | 선택 일괄 처리 REQ-CONT-015, 흡수 AC REQ-CONT-016 |
| 20 | `dispTrashAdminList` | `dispTrashAdminList-n5hstd.json` | 대응 있음 | 필터 REQ-CONT-014, 선택 일괄 처리 REQ-CONT-015 |
| 21 | `dispTrashAdminView` | `dispTrashAdminView-n5o6co.json` | 의도적 제외 | 사유: 레거시 자체가 서버 오류(`trash.admin.view.php:106` `getTrashSrl() on null`). 2026-11-28 사용자 결정 A |
| 22 | `dispEditorAdminIndex` | `dispEditorAdminIndex-g3jlo.json` | 의도적 제외 | 사유: 레거시 editor 모듈 DROP(Tiptap 대체, `SPEC-CONTENT-PARITY-001/spec.md:71-73`). 2026-11-28 사용자 결정 B |
| 23 | `dispEditorAdminSetupComponent` | `dispEditorAdminSetupComponent-122cq8u.json` | 의도적 제외 | 사유: #22 와 같음. 사용자 결정 B |
| 24 | `dispFileAdminList` | `dispFileAdminList-xn826d.json` | 대응 있음 | 게시판 필터·검색 대상 REQ-CONT-014, 흡수 AC REQ-CONT-016 |
| 25 | `dispFileAdminEdit` | `dispFileAdminEdit-xn3hbl.json` | 격차 | REQ-CONT-019 (화면 필드는 레거시 `modules/file/tpl/file_edit.html` 로 확인) |
| 26 | `dispFileAdminUploadConfig` | `dispFileAdminUploadConfig-1ivspvu.json` | **격차** (대응 있음에서 재분류) | 저장값을 업로드가 읽지 않음. REQ-CONT-017·018. 외부 미디어 도구 필드는 §4 제외 |
| 27 | `dispFileAdminDownloadConfig` | `dispFileAdminDownloadConfig-1nbdrpt.json` | **격차** (대응 있음에서 재분류) | 저장값을 다운로드가 읽지 않음. REQ-CONT-017·018. `download_short_url` 은 §4 제외 |
| 28 | `dispFileAdminOtherConfig` | `dispFileAdminOtherConfig-fb7k8b.json` | 격차 | REQ-CONT-018 (`save_changelog`) |
| 29 | `dispPollAdminList` | `dispPollAdminList-1a7m1pe.json` | 대응 있음 | 검색 REQ-CONT-014 |
| 30 | `dispPollAdminConfig` | `dispPollAdminConfig-apxzgm.json` | 격차 | `skin` 은 REQ-CONT-005. `colorset` 은 사용자 결정 C 로 제외 |
| 31 | `dispPollAdminResult` | `dispPollAdminResult-ho7vkx.json` | 대응 있음 | 레거시가 파라미터 없이 오류 문구만 내 필드 비교 불가. 결과 화면 존재 |
| 32 | `dispSpamfilterAdminDeniedIPList` | `dispSpamfilterAdminDeniedIPList-fogite.json` | 대응 있음 | 여러 줄 일괄 등록·설명 REQ-CONT-020 |
| 33 | `dispSpamfilterAdminDeniedWordList` | `dispSpamfilterAdminDeniedWordList-132sbza.json` | 대응 있음 | 여러 줄 일괄 등록·설명 REQ-CONT-020 |
| 34 | `dispSpamfilterAdminConfigBlock` | `dispSpamfilterAdminConfigBlock-zg8re1.json` | 대응 있음 | 차단 대상·메시지·대역·예외 REQ-CONT-020 |
| 35 | `dispSpamfilterAdminConfigCaptcha` | `dispSpamfilterAdminConfigCaptcha-1ianv6e.json` | 대응 있음 | 캡차는 보안 설정 키로 실제 적용 중. 저장소 단일화·누락 필드·대상 동작 5종 REQ-CONT-020. 제공자는 Turnstile 만(2026-11-29 사용자 결정, §4) |
| 36 | `dispSpamfilterAdminConfigCaptchaTest` | `dispSpamfilterAdminConfigCaptchaTest-198uwqw.json` | 격차 | REQ-CONT-021 |
| 37 | `dispPageAdminContent` | `dispPageAdminContent-13j7t44.json` | 대응 있음 | 일괄 설정·검색 REQ-CONT-003 |
| 38 | `dispPageAdminInfo` | `dispPageAdminInfo-9tonj8.json` | 대응 있음 | robots·메타·분류·캐시 주기 REQ-CONT-001·002·007 |
| 39 | `dispPageAdminGrantInfo` | `dispPageAdminGrantInfo-1poko6w.json` | 대응 있음 | 단계 선택·관리자 지정 REQ-CONT-004 |
| 40 | `dispPageAdminSkinInfo` | `dispPageAdminSkinInfo-19f5inr.json` | 격차 | REQ-CONT-005 |
| 41 | `dispPageAdminMobileSkinInfo` | `dispPageAdminMobileSkinInfo-1dap4hl.json` | **의도적 제외** | 사유: #9 와 같음(사용자 결정 C) |
| 42 | `dispPageAdminPageAdditionSetup` | `dispPageAdminPageAdditionSetup-j4xmhs.json` | 의도적 제외 | 사유: 필드 전부가 에디터 설정이라 에디터 DROP 에 종속. 사용자 결정 B |
| 43 | `dispModuleAdminCategory` | `dispModuleAdminCategory-jt4scl.json` | 격차 | REQ-CONT-007 |
| 44 | `dispModuleAdminCopyModule` | `dispModuleAdminCopyModule-19j439a.json` | 격차 | REQ-CONT-008 |
| 45 | `dispTagAdminConfig` | `dispTagAdminConfig-grj4gz.json` | 격차 | REQ-CONT-022 |

집계: 대응 있음 21 · 격차 18 · 의도적 제외 6 = 45. 판정 누락 0.

### 2.3 이미 충족된 것 — 새로 만들지 않고 재사용·보존

- 게시판 생성·삭제(`admin.module.create/delete`, 인덱스 모듈 삭제 거부), 모듈 편집 화면 3필드(`ModuleEditForm.tsx`).
- 게시판 목록 크기·페이지 창: 방문자 목록이 `board.listCount`·`board.pageCount` 를 이미 쓴다
  (`packages/board/src/routes/index-page.tsx:104-105`). REQ-CONT-002 는 이 동작을 보존한다.
- 문서·댓글 목록의 게시판·상태·작성자 ID·IP·비밀 필터, 일괄 휴지통·삭제·이동, TEMP 복구·삭제, cursor 페이징
  (`SPEC-CONTENT-PARITY-001` M3). 문서 신고는 `DocumentReport` 한 저장소로 모인다(`commentReport` 는 더 이상 쓰지 않음,
  `packages/spam/src/filter/spam-filter.ts:223`).
- 휴지통 목록·타입 필터·행 단위 복원·영구 삭제·전체 비우기(`admin.trash.*`, `TrashClient.tsx`).
- 파일 목록 검색·타입 필터·정렬·일괄 삭제(`admin.file.list/bulkDelete`).
- 스팸필터 금지어·차단 IP·요청 제한 규칙은 실제 스팸 판정이 읽는다(`packages/spam/src/filter/spam-filter.ts`,
  `packages/admin/src/spamfilter/guard.ts`). 캡차는 보안 설정 키(`security.captcha.*`)로 로그인·가입에 적용된다
  (`apps/web/lib/auth/config.ts:121-130`, `apps/web/lib/auth/actions.ts:115-117`). 이 키를 쓰는 화면은 보안 설정
  화면(`/admin/settings/security`, `admin.settings.updateCaptcha`)이며 2026-11-28 `2f30dc7` 로 연결되었다.
- 공지 제외: 목록 조회가 `Board.exceptNotice` 를 이미 읽는다(`packages/document/src/document.ts:824`). 의미 차이는
  REQ-CONT-002 가 다룬다.
- 태그 목록·병합·이름 변경·삭제(`app/admin/tags/actions.ts` → `packages/tag`).
- 관리자 가드: `protectedAdminProcedure`, Server Action·라우트 핸들러 용 `assertAdminServerAction`·
  `adminServerActionCheck`(`lib/auth/admin-guard.ts:23,40`). 분류·확장 변수 페이지의 Server Action 은 이미
  `assertAdminServerAction()` 을 부른다(`categories/page.tsx:51,79`, `extra-keys/page.tsx:52,89`).
- 관리자 tRPC mutation 의 AdminLog 자동 기록: `auditLogger`(`server/api/trpc.ts:96`). **부분 충족** — 대상 열을
  `target: ''` 로 비워 둔다(`trpc.ts:107`). 개발 DB 의 `admin_logs` 17행 모두 대상 열이 비어 있다. 또 이 SPEC 이
  다루는 작업 가운데 여러 곳이 직접 기록을 더해 한 작업이 2행 이상을 남긴다 — 스팸필터 라우터 9곳, 설문 라우터
  4곳(`poll.ts:130,185,215,280`), `module.bulk`(`module.ts:283`), 문서 설정 저장(`routers/admin/document.ts:110`, 키마다
  1행), 보안 설정 캡차 저장(`routers/admin/settings.ts:217`, 키마다 1행), 그리고 문서·댓글·파일 일괄 처리는 **항목마다**
  1행을 쓴다(`packages/document/src/admin.ts:289`, `packages/comment/src/admin.ts:186`, `packages/file/src/admin.ts:556`).
  페이지 설정 저장 Server Action(`app/admin/pages/[instanceId]/edit/actions.ts:56-84`)은 기록이 없다. 전체 목록은
  `research.md` §2.8, 처리는 REQ-CONT-025·`design.md` D10.

### 2.4 다른 영역과의 경계 (교차 SPEC 인계)

- 첨부 다운로드 포인트 차감·포인트 부족 시 다운로드 거부는 `SPEC-LEGACY-PARITY-002` REQ-MEMB-012·015 소관이다.
  이 SPEC 의 파일 다운로드 설정은 다운로드 권한·외부 링크·인라인 표시만 적용한다(REQ-CONT-017, `design.md` D8).
- 게시판별 포인트 금액 화면은 002 REQ-MEMB-013 소관이다. 모듈 복사(REQ-CONT-008)는 그 열을 함께 복사만 한다.
- 문서·댓글 하단 목록(`use_bottom_list`·`skip_bottom_list_*`)과 방문자 화면 act 자체의 parity 는
  `SPEC-LEGACY-PARITY-009` 로 넘긴다(`plan.md` A.7). 하단 목록 설정은 이 SPEC 의 게시판 설정 저장 항목에서 제외한다(§4).
  다만 이 SPEC 의 관리자 설정이 적용되면서 바뀌는 방문자 경로(목록 정렬·공지·검색 결과 수·머리·꼬리 텍스트·목록 항목·
  메타데이터·글 아이콘, 포함 게시판, 접근 권한·상담 모드 판정, 익명 표시, 글·댓글 쓰기 입력 정리·길이·상태 제한, 수정·
  삭제 보호, 댓글 삭제 자리 남김, 댓글 작성 시 글 갱신, 조회 수, 신고 중복 판정, 태그 분리, 업로드·다운로드 판정, 캡차
  요구)는 이 SPEC 이 고치고 009 는 다시 소유하지 않는다.
- 감사 기록의 대상 열 공급(`trpc.ts` `auditLogger` 확장)은 002 의 M8 도 같은 일을 계획한다. 먼저 실행되는 SPEC 이
  구현하고 나중 SPEC 은 같은 계약을 재사용한다(`plan.md` A.2, `design.md` D10).

### 2.5 영역 귀속 — `SPEC-LEGACY-PARITY-000` v0.3.0 개정에 따름

판정표 단계는 수집 그룹 '콘텐츠'를 따라 page 6 · module 2 · tag 1 = **9** act 를 003 판정표에 넣었고, 006 판정표
(`lgp-006-advanced.md`)에는 이 9개가 없다(중복 0, `README.md` 판정 누락 점검). 000 v0.2.0 §2.3 은 이 9개를 006 에
배정하고 있었으므로, 2026-11-29 사용자 결정에 따라 000 을 먼저 v0.3.0 으로 개정했다(REQ-LGP-001 "영역 재배정은 본 SPEC
개정이 선행"). 개정된 000 §2.3 은 003 에 board 10 · comment 3 · document 6 · editor 2 · file 5 · poll 3 · spamfilter 5 ·
trash 2 · page 6 · module 2 · tag 1 = **45** act 를 배정하고 006 을 46 에서 37 로 줄였다. 이 SPEC 은 그 45개를 판정하고
구현한다. 옮긴 9개: `dispPageAdminContent`·`dispPageAdminInfo`·`dispPageAdminGrantInfo`·`dispPageAdminSkinInfo`·
`dispPageAdminMobileSkinInfo`·`dispPageAdminPageAdditionSetup`·`dispModuleAdminCategory`·`dispModuleAdminCopyModule`·
`dispTagAdminConfig`.

### 2.6 흡수 대상 `SPEC-CONTENT-PARITY-001` 의 기록 오류 (sync 단계 인계)

이 SPEC 은 그 SPEC 디렉터리를 고치지 않는다. 아래 목록은 REQ-LGP-006 에 따라 그 SPEC 을 superseded 로 바꿀 때
sync 단계(manager-docs)가 함께 정정한다. 출처: `content-parity-001-ac-ledger.md` §2~§4.

- `progress.md:96` `ac_pass_count: 11` — 나열된 번호는 9개다. acceptance 번호 기준 정답은 9(001·002·003·006·009·013·014·015·016).
- `progress.md:97` `ac_pass_with_debt_count: 7` — 개수는 맞으나 번호가 한 칸 밀렸다. 정답은 004·005·007·008·010·011·012.
- `progress.md:28-30` 번호 밀림: 004(타입 필터)는 acceptance 에 없는 항목, 005(복원 영속) → AC-CPAR-004, 첫 번째 006
  (영구 삭제) → AC-CPAR-005. `progress.md:68` 의 per-board 링크 행은 AC-CPAR-013 이 아니라 AC-CPAR-014 다.
- `progress.md:88` `[staged]` 자리표시자 — 실제 커밋은 `baf71b3`(문서 커밋, `mail-log.test.ts` 의 `timeout: 30000` 추가).
- `progress.md:14` §E.2 머리말 "M4~M7 미착수" — §E.3 의 "M1~M7 전체 완료"와 충돌한다.
- §E.4 가 `_<pending sync-phase>_` 이고, `acceptance.md` 의 Definition of Done 체크박스가 비어 있다.

## 3. 요구사항 (GEARS)

우선순위는 High / Medium / Low 세 단계다. 근거 표기는 REQ-LGP-002 를 따른다(근거 파일명은 `pages/` 아래 상대
이름). "게시판·페이지"는 `ModuleInstance` 의 `moduleCode` 가 `board`·`page` 인 인스턴스다.

### 3.A 게시판·페이지 설정 — `dispBoardAdminBoardInfo` · `dispPageAdminInfo` · `dispBoardAdminContent` · `dispPageAdminContent`

**REQ-CONT-001 (복합: Ubiquitous + Event-driven) — Priority High**: The board settings screen SHALL let an
administrator edit and save, for one board, the mid, browser title, description, layout, skin, module category, list
count, search result list count, page count, sort target and sort direction, notice exclusion, the list columns and
their order, header text, footer text, robots tag, meta keywords, meta description, consultation mode, anonymous mode
together with the anonymous name pattern and the option that exempts board managers and administrators from
anonymity, special-character filtering, the inline data URL size limit, the comment deletion placeholder mode, the
option that a new comment updates its document, update log, trash use, allowed document statuses, document and
comment length limits, the comment count at which a document and the reply count at which a comment can no longer be
edited or deleted, the number of days after which a document or a comment can no longer be edited or deleted, and the
options that protect documents and comments written by a site administrator from being edited or deleted by anyone
else; the page settings screen SHALL additionally let an administrator edit and save the robots tag, meta keywords,
meta description, module category, and page caching interval; every saved value SHALL be returned unchanged when the
settings are read again; and WHEN an administrator saves a board with a changed mid, the admin console SHALL reject a
mid that is malformed or already used on the site without changing any setting, and otherwise SHALL serve the board at
the new mid and change every menu item that linked to the old mid to link to the new one. 근거:
`dispBoardAdminBoardInfo-1w21m54.json` 폼 필드 `board_name`·`browser_title`·`description`·`layout_srl`·`skin`·
`module_category_srl`·`list_count`·`search_list_count`·`page_count`·`order_target`·`order_type`·`except_notice`·`list`·
`header_text`·`footer_text`·`robots_tag`·`meta_keywords`·`meta_description`·`consultation`·`use_anonymous`·
`anonymous_name`·`anonymous_except_admin`·`filter_specialchars`·`inline_data_url_limit`·`comment_delete_message`·
`update_order_on_comment`·`update_log`·`trash_use`·`use_status[]`·`document_length_limit`·`comment_length_limit`·
`protect_delete_content`·`protect_update_content`·`protect_delete_comment`·`protect_update_comment`과 각 `*_limit`·
`protect_document_regdate`·`protect_comment_regdate`(체크와 `*_limit` 일수)·`protect_admin_content_delete`·
`protect_admin_content_update`, 레거시 화면 `modules/board/tpl/board_insert.html:32,198,286-295,313-359,363-430`·기본값
`modules/board/board.model.php:14-80`, `dispPageAdminInfo-9tonj8.json` 필드 `robots_tag`·`meta_keywords`·`meta_description`·
`module_category_srl`·`page_caching_interval`. mid 변경의 중복 거부와 메뉴 주소 갱신은 레거시
`modules/module/module.controller.php:507`(중복 mid 거부)·`:557-566`(옛 mid 를 가리키던 메뉴 항목 주소를 새 mid 로)를
따른다. 지금 `admin.module.update` 입력에는 mid 가 없다(`research.md` §1 #3). 쓰기 경로는 관리자 tRPC 프로시저 하나로
둔다(`design.md` D1). 새 필드의 저장 위치·기본값·레거시 의미는 `design.md` D15.

**REQ-CONT-002 (State-driven) — Priority High**: WHILE a board or page has saved display settings, the visitor
board list and page screens SHALL apply them: the board list SHALL order documents by the saved sort target and
direction whenever the visitor has not chosen a sort, SHALL show notices only in the notice area above the list
while notice exclusion is on and SHALL show them both in the notice area and in their regular position in the list
while it is off, SHALL use the saved search result list count for search result pages, SHALL show the saved list
columns in the saved order, and SHALL render the saved header and footer text above and below the list; and both the
board and the page SHALL emit the saved robots tag, meta keywords, and meta description in the page metadata, where a
robots value saved on the board or page replaces the site-wide robots value for that page and an unsaved robots value
leaves the site-wide value in effect. WHILE a board has saved feature settings, the board's visitor list, view,
write, edit, and delete flows SHALL apply them: while consultation mode is on, a visitor who is neither a board
manager nor holds the consultation-read permission SHALL see, apart from notices, only the documents that visitor
wrote, and a visitor who is not logged in SHALL be refused the list, view, and write; while anonymous mode is on, a
document or comment SHALL be recorded and shown with a name generated from the saved anonymous name pattern instead of
its author's name, except that the author is shown normally where the exemption option is on and the author is a
board manager or administrator; while special-character filtering is on, the write and edit flows SHALL remove
right-to-left override and Hangul filler characters from the title, content, and tags and SHALL shorten every run of
more than three combining marks to three; the write and edit flows SHALL reject content that contains an inline data
URL larger than the saved inline data URL limit, SHALL reject document or comment content longer than the saved length
limit unless the writer is a board manager, and SHALL accept only the saved allowed document statuses; the edit and
delete flows SHALL refuse a visitor who is not a board manager when the document has at least the saved comment count,
when the comment has at least the saved reply count, or when the document or comment is older than the saved number of
days, and SHALL refuse anyone other than a site administrator who edits or deletes a document or comment written by a
site administrator while the corresponding protection option is on; deleting a comment SHALL leave a "deleted comment"
placeholder in its place for every deleted comment or only for a deleted comment that has replies, according to the
saved placeholder mode; adding a comment SHALL update its document's last-update time and update order only while the
comment-updates-document option is on; and WHILE a board has no saved value for the list columns, the inline data URL
limit, or the placeholder mode, those flows SHALL behave as before this SPEC — the current six list columns, no inline
data URL limit, and no placeholder. robots 값은
레거시와 같게 `all`(색인 허용)·`noindex` 두 가지다(`modules/board/tpl/board_insert.html:47-48`). 지금 루트 레이아웃은
사이트 전체에 `robots: { index: false, follow: false }` 를 낸다(`apps/web/app/layout.tsx:30`). 그래서 `all` 을 저장한
게시판·페이지는 색인 허용 메타를 내고, 아무것도 저장하지 않은 게시판·페이지는 지금처럼 전역 `noindex` 를 따른다
(롤아웃 시점에 바뀌는 화면 없음, `design.md` D1). 근거: REQ-CONT-001 과 같은 필드, 공지 제외의 레거시 의미는
`modules/board/board.view.php:32`(기본 켜짐)·`modules/document/document.model.php:1463`(켜짐이면 일반 목록에서
공지 제외). 지금 상태(`research.md` §2.6): 목록 정렬은 방문자 쿼리 `sort` 만 보고 `orderTarget` 을 읽지 않는다
(`packages/document/src/document.ts:681-688`). 공지 제외 값은 읽지만(`document.ts:824`) 일반 목록은 값과 무관하게
항상 공지를 빼고, 값이 켜지면 공지 영역 자체를 없앤다. 레거시 의미 채택과 기존 행 이전은 2026-11-29 사용자 결정이며
(`design.md` D4), 이전 뒤 눈에 띄게 바뀌는 것은 지금 값이 켜진(true) 게시판뿐이다 — 공지가 어디에도 보이지 않던 화면이
위 공지 영역에 공지를 보이게 된다. 지금 값이 꺼진 게시판은 화면이 그대로다. 메타데이터는
게시판만 제목·설명을 내고 페이지 인스턴스는 빈 객체를 돌려준다(`apps/web/app/[mid]/page.tsx:35-77`). 목록 크기·
페이지 창(`listCount`·`pageCount`)은 이미 적용되며(`index-page.tsx:104-105`) 그대로 유지한다. 머리·꼬리 텍스트의
HTML 은 저장 시 기존 본문 sanitize 규칙으로 정리한다(`design.md` D1).
기능 설정의 레거시 동작(`research.md` §2.17): 상담 모드 `modules/board/board.view.php:74-84`, 익명 이름 생성
`board.controller.php:871-873,905-1012`(`$NUM`·`$DAILYNUM`·`$DOCNUM`·`$DOCDAILYNUM`, `STR` 변형, `:1~8` 자릿수, 기본 `anonymous`),
특수 문자 정리 `board.controller.php:33-47` → `common/functions.php:638-663` `utf8_clean`(BOM·RLO·한글 채움 문자 제거,
결합 문자 4개 이상을 3개로), 인라인 데이터 URL 상한 `board.controller.php:63-72`(글)·`:487`(댓글, 관리자에게도 적용,
기본 64KB), 길이 제한 `:57-61`·`:480-481`(게시판 관리자 면제), 허용 상태 `:119-130`, 수정·삭제 보호 `:154-183`·`:360-383`
(글)·`:577-603`·`:656-681`(댓글) — 댓글 수·대댓글 수·일수 보호는 게시판 관리자 면제, 최고 관리자 글 보호는 최고 관리자만
통과, 댓글 삭제 자리 남김 `:686-700`(`no`·`yes`·`only_comment`), 댓글 작성 시 글 갱신 `:543`. 지금 rhymix-ts 는 상담·익명·
길이 제한·허용 상태·보호 열을 읽지 않고(`research.md` §2.16), 특수 문자 정리·인라인 데이터 URL 상한·목록 항목 선택·
자리 남김이 없다. 목록 표는 번호·제목·작성자·작성일·조회수·추천수 6열로 고정이다(`packages/board/src/routes/index-page.tsx:163-168`).
댓글 작성은 글 행을 `commentCount` 증가로 갱신하므로(`packages/comment/src/service.ts:119-121`) Prisma `@updatedAt` 에 의해
글의 `lastUpdate` 가 함께 바뀐다고 읽힌다(코드 읽기, `research.md` §2.16). 미저장 기본값과 롤아웃 영향은 `design.md` D15.

**REQ-CONT-003 (복합: Event-driven + Ubiquitous) — Priority Medium**: WHEN an administrator selects boards or pages in the board or
page list and applies bulk settings, the admin console SHALL apply the chosen module category, layout, skin,
description, header text, and footer text — or clear the description, header text, or footer text where the
corresponding "delete" option is chosen — and the chosen permission defaults to every selected instance in one
transaction; the board and page lists SHALL be searchable by mid, title, and description; and the board delete
confirmation SHALL show the number of documents the board holds before the administrator confirms the deletion. 근거:
`dispBoardAdminContent-1aflwat.json` 일괄 폼 필드 `module_category_srl`·`layout_srl`·`skin`·`description`·
`description_delete`·`header_text`·`header_text_delete`·`footer_text`·`footer_text_delete`, 권한 폼 필드
`list[]`·`view[]`·`write_document[]` 등과 `*_default`, 검색 폼 `search_target`·`search_keyword`;
`dispPageAdminContent-13j7t44.json`. `mskin`·`mlayout_srl`·`use_mobile` 은 사용자 결정 C 로 제외(§4). 삭제 확인의 글 수는
`dispBoardAdminDeleteBoard-1jgtp5r.json`, 레거시 `modules/board/tpl/board_delete.html:13-14`(`document_count`)·
`board.admin.view.php:245-246`(`getDocumentCount`)이다. 지금 확인 대화상자는 mid 만 보인다
(`apps/web/components/admin/DeleteModuleButton.tsx:54`). 포함은 2026-11-29 moai 기본값 결정이다(README § moai 기본값 결정
(2026-11-29, 2차)).

**REQ-CONT-004 (Ubiquitous) — Priority Medium**: The board and page permission screens SHALL let an administrator
set, for every action including access and management, either a grant level — everyone, logged-in members, or
board managers only — or a list of member groups, and SHALL let an administrator designate individual members as
managers of that board or page; and permission checks SHALL grant a designated manager every action on that board
or page, and SHALL deny access to the board or page entirely to a visitor who fails the access permission. 근거:
`dispBoardAdminGrantInfo-fiqnta.json` 필드 `access[]`·`manager[]`·각 항목 `*_default`·`admin_member`,
`dispPageAdminGrantInfo-1poko6w.json` 필드 `access`·`manager`·`*_default`·`admin_member`. 지금 rhymix-ts 는 그룹 id
목록만 받는다(`packages/board/src/permissions.ts`, 7개 액션). 저장 형태는 `design.md` D12. 관리자 범위
(`admin_scopes[]`)는 §4 의도적 제외(moai 기본값 결정).

**REQ-CONT-005 (Ubiquitous) — Priority Medium**: The admin console SHALL provide, for each board, each page, and
the poll module, a skin settings screen that shows the skins registered for that module type, lets an administrator
choose one and set the variables that the chosen skin declares, and persists both; and the visitor screens of that
board, page, or poll SHALL render with the chosen skin and its saved variables. 근거:
`dispBoardAdminSkinInfo-1x4wp4p.json`(스킨 정보·스킨 변수 폼), `dispPageAdminSkinInfo-19f5inr.json` 스킨 변수
`display_title`, `dispPollAdminConfig-apxzgm.json` 필드 `skin`. 기본 페이지 스킨은 `display_title` 변수를 선언하고,
값이 꺼지면 페이지 화면에서 제목을 그리지 않는다. 지금 렌더링은 스킨을 읽지 않으며(`resolveSkin` 호출처 0,
`research.md` §2.4) 스킨 등록 행도 0개다. 저장 구조는 `design.md` D6. `colorset`·모바일 스킨은 사용자 결정 C 로 제외.

**REQ-CONT-006 (State-driven) — Priority Low**: WHILE a board has other boards selected for inclusion, the visitor
board list SHALL also show documents from those boards that were registered within the saved number of days,
including or excluding their notices according to the saved notice option, ordered together with the board's own
documents; and the board addition settings screen SHALL let an administrator set the included boards, the day
limit, and the notice option. 근거: `dispBoardAdminBoardAdditionSetup-1nr41qh.json` 필드 `include_modules[]`·
`include_days`·`include_notice`.

### 3.B 모듈 분류·모듈 복사 — `dispModuleAdminCategory` · `dispModuleAdminCopyModule`

**REQ-CONT-007 (Ubiquitous) — Priority Medium**: The admin console SHALL provide a module category screen where an
administrator can create, rename, and delete module categories, and the board and page settings, bulk settings, and
lists SHALL let an administrator assign a board or page to one category or none and show and filter by that
category; deleting a category SHALL leave its boards and pages uncategorized. 근거:
`dispModuleAdminCategory-jt4scl.json` 필드 `title`(행 수정 폼은 `module_category_srl`), 분류 선택은
`dispBoardAdminBoardInfo`·`dispBoardAdminContent`·`dispPageAdminInfo` 의 `module_category_srl`. 지금 저장소가 없다
(`schema.prisma` 에 분류 모델 0건). 레거시는 분류를 지워도 모듈 행의 분류 번호를 비우지 않지만, rhymix-ts 는
미분류로 바꾼다(§4 의도적 차이, `design.md` D3, `README.md` § moai 기본값 결정 (2026-11-29)).

**REQ-CONT-008 (Event-driven) — Priority Medium**: WHEN an administrator copies a board or page with between one
and ten new mid values and optional browser titles, the admin console SHALL create one new instance per mid that
carries the source instance's settings, permissions, skin and skin variables, per-board point amounts, and extra
variable definitions, and for a page its body content, using the mid as the browser title when none is given, and
SHALL copy no documents, comments, categories, or files; and WHEN any given mid is invalid or already used on the
site, the copy flow SHALL create none of the requested instances and report the failing mid. 근거:
`dispModuleAdminCopyModule-19j439a.json` 필드 `mid_1..10`·`browser_title_1..10`. 복사 범위는 레거시
`procModuleAdminCopyModule`(`modules/module/module.admin.controller.php:85-232`)과 복사 트리거
(`document.controller.php:4003` 확장 변수, `point.class.php:39` 포인트 설정)를 따른다. 포인트 금액은 002 M1 이 만든
게시판 열(`Board.pointPer*`·`pointOverrides`, HEAD `b1ca8a0` `schema.prisma:813-821`)이다. 전체 거부는 moai 기본값 결정이다
(§4 의도적 차이, `design.md` D11, `README.md` § moai 기본값 결정 (2026-11-29)).

### 3.C 분류·확장 변수 — `dispBoardAdminCategoryInfo` · `dispBoardAdminExtraVars`

**REQ-CONT-009 (Ubiquitous) — Priority High**: The board category screen SHALL let an administrator edit an existing
category's title, description, color, parent, allowed member groups, expanded state, default flag, and order, and
set the board-level options to hide the category selector and to allow documents without a category; the board
extra-variable screen SHALL let an administrator edit an existing extra variable's name, type, required flag, search
flag, options, and default value, and change the order of extra variables; and every category and extra-variable
create, edit, reorder, and delete SHALL go through the `admin.category.*` and `admin.contentExtraKey.*` tRPC
procedures rather than writing the database directly from the page. 근거:
`dispBoardAdminCategoryInfo-1fb73sq.json` 필드 `category_title`·`category_description`·`category_color`·`parent_srl`·
`group_srls[]`·`expand`·`is_default`·`hide_category`·`allow_no_category`, `dispBoardAdminExtraVars-1v4y1hc.json`
(`var_idx` 기반 편집 폼). 라우터 `update`·`reorder` 는 있으나 화면 호출처 0이고(`lgp-003-content.md` §5 #1·#4),
추가·삭제는 페이지 Server Action 이 Prisma 를 직접 쓴다(`lgp-005-006-unverified-check.md` §F-2). 쓰기 경로 결정은
`design.md` D2.

### 3.D 문서·신고 — `dispDocumentAdminConfig` · `dispDocumentAdminAlias` · 신고 화면 4개 · 목록 2개

**REQ-CONT-010 (복합: Event-driven + Ubiquitous) — Priority Medium**: WHEN a visitor opens a document, the document
view flow SHALL increase that document's read count according to the saved view-count option — every view for "all";
once per browser session for "some"; once per browser session and never for the document's author (same member, or
same IP address as the author) for "once", which is the default; and never for "none"; the document settings screen
SHALL let an administrator set that option and choose the document icon set among the registered icon sets while
keeping the existing rhymix-ts document settings; and the visitor board list SHALL show next to each document title,
drawn from the chosen icon set or from the default set when none is chosen, a "new" icon for a document registered
within the last 12 hours, otherwise an "updated" icon for a document last updated within the last 12 hours, a
"secret" icon for a secret document, and an "attachment" icon for a document with attachments. 근거:
`dispDocumentAdminConfig-hf4g6i.json` 필드 `view_count_option`(값 `all`·`some`·`once`·`none`, 레거시 기본 `once`)·`icons`.
아이콘은 레거시 `modules/document/document.item.php:1355-1397`(`getExtraImages` — 비밀·새 글·수정 글·첨부)·`:1434-1472`
(`printExtraImages` — 고른 세트, 없으면 `default`), 저장 `document.admin.controller.php:57,62-75`, 화면
`tpl/document_config.html:25-31`, 12시간은 기본 게시판 스킨 변수 `duration_new` 기본값(`modules/board/skins/default/_header.html:11-13`,
`list.html:95`)이다. 레거시가 내장한 세트는 `default` 하나이고 "사용 안 함"을 골라도 `default` 가 나온다(`tpl/icons/default/`,
lang `about_cmd_pc_icon_setting`). 레거시 GIF 자산은 옮기지 않고 rhymix-ts 의 기본 세트를 둔다(§4). 지금 방문자 목록은 제목
옆에 댓글 수만 보인다(`packages/board/src/routes/index-page.tsx:182-183`). 포함은 2026-11-29 moai 기본값 결정이다
(`research.md` §2.17). 모바일 아이콘 `micons` 는 사용자 결정 C 로 제외(§4).
조회 수 동작은 레거시 `modules/document/document.controller.php:1732-1790` 이다. 지금 `readedCount` 를 늘리는 코드가 없어 조회 수가
항상 0 이다(`research.md` §2.5). 세션 단위 판정 방식은 `design.md` D5. 기존 설정 `allowGuestWrite`·`pageSize`·
`sortOrder` 는 보존한다(REQ-CONT-024).

**REQ-CONT-011 (Ubiquitous) — Priority Medium**: The admin console SHALL provide a document alias screen that lists
documents with an alias, searchable by title or alias, and lets an administrator set, change, or clear a document's
alias, rejecting an alias already used by another document. 근거: `dispDocumentAdminAlias-1fkritz.json` 필드
`alias_title`. 백엔드 `admin.document.listAliases/setAlias`(`document.ts:351,392`)를 쓴다. 화면 호출처는 지금 0이다.

**REQ-CONT-012 (복합: Ubiquitous + Event-driven) — Priority Medium**: The reported-document and reported-comment screens SHALL show the
number of reports per target and open a report log for one document or comment that lists every report with
reporter, reason, and time; and WHEN an administrator cancels the reports on selected targets, the admin console
SHALL clear their reported state and, unless "prevent re-reporting" is chosen, remove their report records so that
the same members can report them again. 근거: `dispDocumentAdminDeclaredLogByDocumentSrl-1tdq51u.json`·
`dispCommentAdminDeclaredLogByCommentSrl-z5yhf.json`(열: 신고자·사유·날짜), `dispDocumentAdminDeclared-1vfuw2q.json`
필드 `cart`·`prevent_redeclare`, 레거시 `procDocumentAdminCancelDeclare`(`document.admin.controller.php:107-130`).
지금 신고 목록은 최신 사유 1건만 보인다(`ReportedDocumentsTable.tsx:92`, `ReportedCommentsTable.tsx:94`). 재신고 방지
표현은 `design.md` D13. 지금 신고 생성의 중복 판정은 `resolved` 여부와 무관하게 같은 신고자의 행을 찾으므로
(`packages/document/src/report.ts:60-66`) 행을 남기고 `resolved = true` 로 바꾸면 재신고가 막힌다.

**REQ-CONT-013 (복합: Ubiquitous + Event-driven) — Priority Medium**: The admin document and comment lists SHALL let
an administrator choose the search target (title or content, author nickname, author user ID, IP address) and filter
comments by trash state, and the comment list's bulk action SHALL offer both moving the selected comments to the trash
and deleting them permanently; and WHEN an administrator deletes or trashes selected documents or comments with "deny
authors" or "deny IPs" chosen, the admin console SHALL set each non-administrator author's member status to denied
through the existing status-change path and add each distinct author IP address — including the IP address of a
selected item written by an administrator — to the spam filter's denied IP list. 근거:
`dispDocumentAdminList-1nfy2rd.json`·`dispCommentAdminList-24m8yi.json` 필드 `search_target`·`search_keyword`·
`deny_authors`·`deny_ips`·`is_trash`(댓글 일괄 처리의 휴지통/삭제 선택, 레거시 `modules/comment/tpl/comment_list.html:27-28`),
레거시 `comment.admin.controller.php:283-315`(관리자 회원은 상태 변경에서 빼지만 IP 는 빼지 않음, `denied=Y`). 지금 댓글
일괄 처리는 영구 삭제뿐이다(`routers/admin/comment.ts:55-66` `bulkDelete`). 댓글 휴지통은 `Comment.deletedAt` 기반 가상
보기다(`routers/admin/trash.ts:12-13`). 차단 IP 판정(`packages/admin/src/spamfilter/guard.ts` `checkSpamGuard`)을 부르는
곳은 글·댓글 작성 경로 두 곳뿐이므로(`routers/content/document.ts:172`, `routers/content/comment.ts:75`) 관리자 IP 가
들어가도 관리자 화면 접근은 막히지 않는다. 그 IP 에서 글·댓글을 쓰려면 차단 목록에서 지워야 한다. 상태 변경은
`changeUserStatus` 를 거쳐 세션 무효화·감사 기록을 유지한다. 작성자 필터가 숫자 ID 입력뿐인 잔여 항목
(`SPEC-CONTENT-PARITY-001` M3)도 닉네임 검색 대상으로 해소된다.

**REQ-CONT-014 (Ubiquitous) — Priority Low**: The admin file list SHALL be filterable by board and searchable by
file name or uploader; the trash list SHALL be filterable by board and searchable by title, content, or the
administrator who trashed the item; and the poll list SHALL be searchable by poll title. 근거:
`dispFileAdminList-xn826d.json`(`module_srl`·`search_target`), `dispTrashAdminList-n5hstd.json`(`is_type`·
`search_target`·`search_keyword`), `dispPollAdminList-1a7m1pe.json`(`search_target`·`search_keyword`). 휴지통 라우터는
`boardId` 입력을 이미 받는다(`trash.ts:50`).

### 3.E 휴지통 일괄 처리와 흡수한 수용 기준

**REQ-CONT-015 (Event-driven) — Priority Medium**: WHEN an administrator selects several trash items and chooses
restore or permanent delete, the admin console SHALL apply the action to exactly the selected items after a
confirmation, report how many succeeded, and leave unselected items unchanged; and WHEN some selected items fail,
the admin console SHALL report which ones failed without undoing the ones that succeeded. 근거:
`dispTrashAdminList-n5hstd.json`, `dispDocumentAdminTrashList-17al4jy.json`(선택 항목 일괄 처리). 지금 선택 상태
코드가 0건이다(`lgp-003-content.md` §5 #2). 부분 실패 보고는 moai 기본값 결정이다(`design.md` D9, `README.md` § moai
기본값 결정 (2026-11-29)). 레거시 `is_all`(전체 비우기/선택 처리)은 기존 비우기와 이 요구의 선택 처리로, `origin_module`
(비우기 범위)은 기존 `admin.trash.empty` 의 범위 선택(all·document·comment)으로 대응한다.

**REQ-CONT-016 (Ubiquitous) — Priority High — 흡수**: The content admin screens SHALL satisfy, when operated by an
administrator against a real database, the seven `SPEC-CONTENT-PARITY-001` acceptance criteria recorded as
PASS-WITH-DEBT — trash restore persistence (AC-CPAR-004), single purge and empty with comment-purge foreign-key
cleanup (AC-CPAR-005), document bulk-action persistence (AC-CPAR-007), TEMP recovery, pagination, IP filter and report
link (AC-CPAR-008), comment bulk-delete persistence (AC-CPAR-010), file search, filter and sort (AC-CPAR-011), and file
bulk-delete persistence (AC-CPAR-012) — with the audit records of these operations following REQ-CONT-025. 근거:
`.moai/reports/legacy-parity-verdicts/content-parity-001-ac-ledger.md` §5(acceptance 번호 기준),
`SPEC-CONTENT-PARITY-001/acceptance.md:36-108`. 런타임 확인 상태: 2026-11-29 실측은 7건 모두 **미확인**으로 끝났다
(`.moai/state/collab/content-parity-001-runtime.md`). `/mnt/d` 위 개발 서버(`next dev --turbopack`)에서 첫 컴파일이
2분 넘게 걸리고 클라이언트 컴포넌트가 하이드레이션되지 않아 관리자 표 화면까지 가지 못했다. 검증 환경(프로덕션
모드 서버)은 `acceptance.md` AC-CONT-016a~e 와 공통 절차가 정한다. 그 실측 파일은 progress 번호(005 = 복원, 006 = 영구
삭제)를 쓰므로 acceptance 번호로는 한 칸 내려 읽는다(`research.md` §6). 흡수 원문은 감사 기록을 "AuditLog 기록"으로만
요구했다. 이 SPEC 에서는 REQ-CONT-025(2026-11-29 사용자 결정: 일괄 작업은 작업당 정확히 1행)가 그 기록의 형태를 정한다.
영구 삭제(`admin.trash.purge/empty`, `admin.document.deleteTemp`)는 지금 `auditLogger` 가 대상 열이 빈 행을 1건 남기고,
문서·댓글·파일 일괄 처리는 항목마다 1행에 `auditLogger` 1행을 더 남긴다(`research.md` §2.8).

### 3.F 파일 — `dispFileAdminUploadConfig` · `dispFileAdminDownloadConfig` · `dispFileAdminOtherConfig` · `dispFileAdminEdit`

**REQ-CONT-017 (복합: Event-driven + Ubiquitous + State-driven) — Priority High**: WHEN a file is uploaded, the upload flow SHALL reject it if its
extension is not in the saved allowed extensions, if it exceeds the saved maximum file size, if the target document
would exceed the saved maximum attachment count, or if the target document's attachments would exceed the saved
total attachment size, and SHALL apply the saved image resize limits; and WHEN a file is downloaded, the download
flow SHALL apply the saved download permission (everyone or members only) and, where hotlink protection is on,
refuse a request whose referrer is another site; administrators SHALL be exempt from the per-file size limit only
where the saved settings say so; and WHILE a given upload or download setting has no value saved by an administrator,
the upload and download flows SHALL behave for that setting exactly as they did before this SPEC — no extension check
beyond the existing MIME allowlist, a per-file limit of the existing 100MB global ceiling, no attachment count or
total size limit per document, no image resizing of the stored original, and downloads open to everyone who may read
the attachment. 근거: `dispFileAdminUploadConfig-1ivspvu.json` 필드 `allowed_filetypes`·`allowed_filesize`·
`allowed_attach_size`·`max_image_width`·`max_image_height`·`max_image_size_admin`, `dispFileAdminDownloadConfig-1nbdrpt.json`
필드 `allow_outlink`. 저장값을 읽는 코드는 지금 설정 라우터뿐이다(`research.md` §2.1). 하드코딩된 전역·MIME 별
상한(`mime.ts:88-97`, 이미지 10MB·문서 25MB·동영상·음성 100MB)은 안전 상한으로 유지한다(REQ-CONT-024). 미설정 시 지금
동작을 지키는 것은 2026-11-29 사용자 결정이다 — 롤아웃 때 허용 범위를 좁히지 않고, 관리자가 값을 바꾼 뒤에만 제한이
생긴다(`design.md` D8). 지금 관리자 화면이 보여 주는 기본값(확장자 5종·10MB·10개·1920×1080,
`packages/admin/src/settings.ts:305-308`)은 실제 업로드보다 좁으므로 그대로 적용하지 않는다. 포인트 차감은 002 소관(§2.4).

**REQ-CONT-018 (Ubiquitous) — Priority Medium**: The file settings screens SHALL additionally let an administrator
set, and the upload and download flows SHALL apply, image auto-rotation, EXIF removal, image quality, the action
taken for oversized images (resize or reject) and whether a resized image keeps its format, image format
auto-conversion per source format, the size threshold below which conversion is skipped, the file extensions and
external sites allowed to link files directly, the file extensions shown inline instead of downloaded, whether
multimedia files may be downloaded directly, and the file extensions search engines may index; and the other
settings screen SHALL let an administrator turn on a file change log that records each attachment's addition and
deletion with time, file, and size. 근거: `dispFileAdminUploadConfig-1ivspvu.json` 필드 `image_autorotate`·
`image_remove_exif_data`·`image_quality_adjustment`·`max_image_size_action`·`max_image_size_same_format`·
`image_autoconv[bmp|jpg|png|webp|avif|heic]`·`pre_conversion_filesize`, `dispFileAdminDownloadConfig-1nbdrpt.json`
필드 `allow_outlink_format`·`allow_outlink_site`·`inline_download_format[]`·`allow_multimedia_direct_download`·
`allow_indexing_format`, `dispFileAdminOtherConfig-fb7k8b.json` 필드 `save_changelog`(레거시
`file.controller.php:1121`, `file.admin.controller.php:481`). 지금 업로드 경로는 설정 없이 EXIF 제거·자동 회전을
항상 한다(`packages/file/src/image-pipeline.ts:58-59`). 두 토글의 기본값은 이 동작을 유지하는 켜짐이다(2026-11-29
사용자 결정, §4 의도적 차이, `design.md` D8). 동영상·외부 미디어 도구 필드와 `download_short_url` 은 2026-11-29 사용자
결정으로 의도적 제외다(§4).

**REQ-CONT-019 (Event-driven) — Priority Low**: WHEN an administrator opens a file from the admin file list, the admin
console SHALL show a file edit screen that lets an administrator rename the file's displayed name and, for an image,
resize it, convert its format, and set its quality, replacing the stored file and updating its recorded size and
dimensions. 근거: `dispFileAdminEdit-xn3hbl.json`(파라미터 없이 열면 레거시 오류), 폼 필드는 레거시
`modules/file/tpl/file_edit.html`(`file_name`, `new_width`·`new_height`·`format`·`quality`, 액션
`procFileAdminEditFileName`·`procFileAdminEditImage`).

### 3.G 스팸필터 — `dispSpamfilterAdmin*` 5개

**REQ-CONT-020 (복합: Ubiquitous + Event-driven) — Priority Medium**: The spam filter screens SHALL let an
administrator register many denied IP addresses or denied words at once from multi-line input with an optional
description per entry; SHALL let an administrator choose which actions the block rules apply to, set a custom block
message, set the IPv4 and IPv6 block range widths, and list IP addresses exempt from blocking; SHALL let an
administrator turn the captcha on or off separately for each of the five target actions — login, signup, password
recovery, document writing, and comment writing — with every target off until an administrator turns it on, and set
the captcha theme, size, target devices, target users (guests only or everyone), and frequency (every time or once per
session); SHALL offer Turnstile as the only captcha provider; the captcha settings saved on the spam filter screen
SHALL be the same stored settings that the security settings screen shows and that the five target flows enforce; and
WHEN a visitor performs a target action whose captcha is on and the saved target devices, target users, and frequency
select that visitor, the corresponding flow — login, signup, the password recovery request, the document write, or
the comment write — SHALL verify the captcha response with the saved secret and SHALL refuse the action without
performing it when the response is missing or fails verification.
근거: `dispSpamfilterAdminDeniedIPList-fogite.json`(`ipaddress_list`), `dispSpamfilterAdminDeniedWordList-132sbza.json`
(`word_list`·`enable_description`), `dispSpamfilterAdminConfigBlock-zg8re1.json`(`blocked_actions[]`·`custom_message`·
`ipv4_block_range`·`ipv6_block_range`·`except_ip`), `dispSpamfilterAdminConfigCaptcha-1ianv6e.json`(`captcha_theme`·
`captcha_size`·`target_devices[]`·`target_actions[]`·`target_users`·`target_frequency`). 레거시 대상 동작은 `signup`·`login`·
`recovery`·`document`·`comment` 다섯 가지다(`modules/spamfilter/spamfilter.admin.controller.php:96-102`). 지금 rhymix-ts 는
로그인·가입에서만 캡차를 검증하고(`apps/web/lib/auth/actions.ts:115-117`, `apps/web/lib/auth/config.ts:121-130`), 비밀번호 찾기
요청(`apps/web/lib/auth/actions.ts:394` `requestPasswordResetAction`)과 글·댓글 작성(`routers/content/document.ts`,
`routers/content/comment.ts`)은 검증하지 않는다(`git grep -nE "captcha\.(recovery|document|comment)" HEAD` 0건). 비밀번호 찾기·글·
댓글 대상의 포함과 기본 꺼짐은 2026-11-29 사용자 결정이다(`README.md` § 사용자 결정 (2026-11-29, 2차)). 지금 스팸필터 캡차
화면은 `captcha` 키에 쓰고(`spamfilter.ts:38,67,79,82`), 로그인·가입은 `security.captcha.*` 키를 읽으며, 그 키는 보안 설정
화면이 쓴다(`research.md` §2.2·§2.7). 두 화면이 다루는 제공자도 다르다(스팸필터 4종, 보안 설정은 Turnstile 만). 저장소를
`security.captcha.*` 로 모으고 제공자를 Turnstile 로 줄이는 것은 2026-11-29 사용자 결정이며, 기존 `captcha` 키와 그
`triggers` 값의 처리는 `design.md` D7 이 정한다. 기존 `captcha` 행의 `recovery`·`document`·`comment` 대상은 옮기지 않는다 —
D7 이전 규칙(로그인·가입과 Turnstile 키만)이 사용자 결정이고, 새 대상의 기본 꺼짐과도 맞는다.

**REQ-CONT-021 (Event-driven) — Priority Low**: WHEN an administrator opens the captcha test screen, the admin console
SHALL render the captcha widget with the saved provider, keys, theme, and size, and WHEN the administrator submits
it, SHALL verify the response with the saved secret and show whether verification passed or failed without changing
any setting. 근거: `dispSpamfilterAdminConfigCaptchaTest-198uwqw.json`(숨은 필드만 있는 테스트 폼).

### 3.H 태그 — `dispTagAdminConfig`

**REQ-CONT-022 (복합: Ubiquitous + Event-driven) — Priority Low**: The tag settings screen SHALL let an administrator choose one or more
tag separators among comma, hash, and space, and WHEN a member enters tags while writing a document, the tag input
and the document save flow SHALL split the input on exactly the saved separators. 근거:
`dispTagAdminConfig-grj4gz.json` 필드 `separators[]`(값 `comma`·`hash`·`space`, 레거시 기본 쉼표·해시,
`modules/tag/tpl/config.html:25-36`). 백엔드 `admin.settings.getTags/updateTags`(HEAD `b1ca8a0` `settings.ts:1312,1321`)는
있으나 화면 호출처 0이고, 태그 입력은 쉼표·Enter 로 고정되어 있다(`packages/board/src/components/TagInput.tsx:121`).
저장값이 없을 때의 기본값은 쉼표만이다(레거시와 다른 의도적 차이, 2026-11-29 사용자 결정, §4, `design.md` D14).

### 3.I 불변식

**REQ-CONT-023 (Ubiquitous) — Priority High — rhymix-ts 고유 보안 불변식**: Every admin surface this SPEC adds or
changes — screens under `app/admin/**`, route handlers under `app/admin/api/**`, Server Actions under `app/admin/**`,
and tRPC procedures under `server/api/routers/admin/**` — SHALL apply the same administrator guard (administrator
check, IP restriction, site lock, two-factor requirement) as `protectedAdminProcedure` and SHALL reject a request that
fails it. 근거 분류: rhymix-ts 고유 보안 불변식(REQ-LGP-005 보존 대상, `lib/auth/admin-guard.ts:23,40`). 방문자 경로
(첨부 다운로드, 문서 조회, 태그 입력)는 대상이 아니며 기존 읽기 권한 규칙을 따른다.

**REQ-CONT-024 (Unwanted) — Priority High**: This SPEC's changes SHALL NOT remove, hide, or weaken any rhymix-ts-only
content capability — the URL blacklist and spam review queue, per-board feed settings, the widget system entry, the
index-module delete protection, the hardcoded global and per-MIME upload size ceilings, the upload virus scan, the
existing rhymix-ts document and poll settings, the attachment read-permission check, or the features verified by the
`SPEC-CONTENT-PARITY-001` acceptance criteria. 근거: REQ-LGP-005, 판정표 §1.3(rhymix-ts 에만 있는 화면).

**REQ-CONT-025 (Ubiquitous) — Priority High**: Every state-changing admin operation in scope — each operation this
SPEC adds or changes, plus the existing operations listed in the scope note below — SHALL leave exactly one
administrator audit record per operation naming the acting administrator, the operation, and its target, whether it
runs as a tRPC mutation, a Server Action, or a route handler; a bulk operation over several items SHALL leave that one
record with every affected item listed in its target, rather than one record per item; the record SHALL carry its
target in the dedicated `AdminLog.target` field in the target format below, never only inside the change details;
an operation that changes nothing, or is rejected by a guard or validation, SHALL leave no record; and the record
SHALL NOT contain secrets such as captcha secret keys. 근거 분류: rhymix-ts 고유 감사 불변식(REQ-LGP-005 보존 대상).
일괄 작업 1행 원칙은 2026-11-29 사용자 결정이다. `auditLogger`(`trpc.ts:96`)는 tRPC mutation 에만 적용되고 대상 열을
빈 문자열로 쓴다(`trpc.ts:107`). 분류·확장 변수 추가·삭제와 페이지 설정 저장은 지금 Server Action 의 Prisma 직접
쓰기라 기록 자체가 없다. 반대로 직접 기록을 더하는 곳은 2행 이상, 항목마다 기록하는 일괄 처리는 항목 수 + 1행을
남긴다(`research.md` §2.8). 해소 방식은 `design.md` D10.

범위의 기존 작업(이 SPEC 이 손대지 않아도 1행 원칙을 적용): 문서 일괄 처리(`admin.document.bulkUpdate` →
`packages/document/src/admin.ts:289`), 댓글 일괄 삭제(`admin.comment.bulkDelete` → `packages/comment/src/admin.ts:186`),
파일 일괄 삭제(`admin.file.bulkDelete` → `packages/file/src/admin.ts:556`), 모듈 일괄 처리(`admin.module.bulk`,
`module.ts:283`), 설문 생성·수정·삭제·설정(`poll.ts:130,185,215,280`), 영구 삭제(`admin.trash.purge/empty`,
`admin.document.deleteTemp`). 그 밖에 이 SPEC 이 손대지 않는 기존 프로시저의 직접 기록(예: 스팸필터의 요청 제한·URL
차단 목록·검토 큐, 메뉴·약관·가져오기)은 소급해 바꾸지 않는다.

대상 형식(2026-11-28 작성, `SPEC-LEGACY-PARITY-002` REQ-MEMB-023 의 형식과 같은 규칙). `<id>` 는 해당 모델의 정수
기본키다. 여러 대상은 id 를 오름차순으로 쉼표로 잇는다. 부분 성공을 허용하는 일괄 작업(휴지통 선택 처리, 파일 일괄
삭제)은 성공한 항목만 넣는다.

| 대상 형식 | 쓰는 작업 |
|---|---|
| `board:<Board.id>` | 게시판 기본 설정(mid 변경과 그에 따른 메뉴 항목 주소 변경 포함)·추가 설정 저장, 분류 표시 옵션 저장, 확장 변수 순서 변경 |
| `module:<ModuleInstance.id>[,<id>…]` | 페이지 기본 설정, 게시판·페이지 권한·스킨 저장, 일괄 설정·모듈 일괄 처리(선택 인스턴스 전부), 모듈 복사(원본 id) |
| `module-category:<id>` | 모듈 분류 생성·이름 변경·삭제 |
| `category:<DocumentCategory.id>` | 게시판 분류 생성·수정·삭제 |
| `extra-key:<DocumentExtraKey.id>` | 확장 변수 생성·수정·삭제 |
| `document:<id>[,<id>…]` | 문서 별칭 설정·해제, 문서 신고 취소, 문서 휴지통 복원·영구 삭제(선택 일괄 포함), TEMP 영구 삭제, 문서 일괄 처리(휴지통·삭제·이동·상태, 차단 옵션 포함) |
| `trash:<all\|document\|comment>` | 휴지통 비우기(선택이 아니라 범위 작업이므로 범위를 대상으로 쓰고, 지운 id 목록은 변경 내용에 둔다) |
| `comment:<id>[,<id>…]` | 댓글 신고 취소, 댓글 휴지통 복원·영구 삭제(선택 일괄 포함), 댓글 일괄 휴지통 이동·삭제(차단 옵션 포함) |
| `file:<FileAttachment.id>[,<id>…]` | 파일 이름 변경·이미지 편집, 파일 일괄 삭제 |
| `poll:<Poll.id>` | 설문 생성·수정·삭제 |
| `spamfilter:denied-ip` · `spamfilter:denied-word` | 차단 IP·금지어 일괄 등록과 삭제(`spamfilter.ts:180,276` 의 삭제 프로시저도 이 형식, 삭제한 항목 값은 변경 내용에 둔다) |
| `settings:<구역>` | 설정 저장. 구역: `document.config`(조회 수 옵션·아이콘 세트 포함), `file.upload`, `file.download`, `file.other`, `spamfilter.block`, `spamfilter.captcha`(대상 동작 5종 포함, 보안 설정 화면 저장도 같음), `tag.config`, `poll.config` |

작성자 차단(REQ-CONT-013)으로 바뀐 회원 상태는 `changeUserStatus` 의 기존 감사 기록을 따르고 이 표의 기록과 별개다.
이 요구는 이 SPEC 이 추가·변경하는 작업과 위 범위 목록의 기존 작업에만 적용하며, 그 밖의 기존 관리자 프로시저의 대상
열을 소급해 채우지 않는다. 일괄 선택은 한 번에 100건 이하로 받는다(문서·댓글·파일 일괄 입력은 이미 `max(100)`, 상한이
없는 `admin.module.bulk` 와 새 일괄 설정·휴지통 선택 처리에도 같은 상한을 둔다).
대상 열에는 색인이 걸려 있어(`schema.prisma` `AdminLog` `@@index([target, createdAt])`) 한 행의 대상 길이에 상한이 있기
때문이다(`design.md` D10).

## 4. Out of Scope

### Out of Scope — 의도적 제외: 에디터 계열과 휴지통 항목 보기

- `dispEditorAdminIndex`·`dispEditorAdminSetupComponent`·`dispPageAdminPageAdditionSetup` — 레거시 editor 모듈 DROP
  (Tiptap 대체). 2026-11-28 사용자 결정 B.
- `dispTrashAdminView` — 레거시 자체 서버 오류 화면. 2026-11-28 사용자 결정 A.

### Out of Scope — 의도적 제외: 모바일 스킨·모바일 레이아웃·컬러셋

- `dispBoardAdminMobileSkinInfo`·`dispPageAdminMobileSkinInfo` 화면 전체, 그리고 설정 필드 `mskin`·`mlayout_srl`·
  `use_mobile`·`mobile_list_count`·`mobile_search_list_count`·`mobile_page_count`·`mobile_header_text`·
  `mobile_footer_text`·`micons`(모바일 문서 아이콘)·설문 `colorset`. 2026-11-28 사용자 결정 C(반응형 한 벌 유지).
  두 화면과 `mobile_*`·`micons` 필드가 결정 C 범위라는 점은 2026-11-29 README 에 기록했고, 의도적 제외 집계에 두 화면을
  더했다(`README.md` § 사용자 결정 (2026-11-29)).

### Out of Scope — 의도적 제외: 외부 미디어 도구 필드와 다운로드 짧은 주소 (사용자 결정 2026-11-29)

- 파일 업로드 설정의 `ffmpeg_*`·`ffprobe_command`·`magick_*`·`max_video_*`·`video_*`·`image_always_reencode`·
  `image_autoconv[gif2mp4]`, 다운로드 설정의 `download_short_url`. 사유: 외부 미디어 도구(ffmpeg·ImageMagick) 의존을
  들이지 않는다(`README.md` § 사용자 결정 (2026-11-29, 2차)). 이미지 처리는 지금처럼 `sharp` 안에서 한다(REQ-CONT-018).

### Out of Scope — 의도적 제외: moai 기본값 결정 (2026-11-29, 사용자가 moai 에 맡김)

근거 소스와 rhymix-ts 쪽 대조는 `research.md` §2.17 에 있다.

- 권한의 관리자 범위 `admin_scopes[]` — 레거시에서 게시판 관리자에게 줄 권한 범위(문서 관리 `moderate:document`·댓글 관리
  `moderate:comment`·모듈 설정 변경 `config:*`)를 고르는 값이다(`modules/module/tpl/module_grants.html:43-46`,
  `module.admin.controller.php:295`, lang `admin_scopes`). 이것을 들이면 모듈별 위임 관리자가 관리자 화면 일부를 쓰는 권한
  체계가 새로 필요하다. rhymix-ts 의 관리자 화면은 사이트 관리자 역할 하나만 있고, REQ-CONT-004 의 게시판 관리자는 그
  게시판의 방문자 쪽 모든 액션을 받는다.
- 댓글 발행·발행 중지 `will_publish` — 레거시 댓글 목록의 일괄 동작으로 댓글 상태를 `0`(대기)·`1`(발행)으로 바꾼다
  (`modules/comment/comment.admin.controller.php:51-162`, `tpl/comment_list.html:29-32`, lang `published_name_list`). 대기
  상태는 게시판의 댓글 승인 설정(`use_comment_validation`, `comment.controller.php:504`)과 짝이다. rhymix-ts 댓글 상태는
  공개 `1`·비밀 `2` 뿐이라(`packages/comment/src/types.ts:10-13`) 대기 상태를 방문자 조회·댓글 수 계산 전부가 걸러야 하는
  발행 체계를 새로 만들어야 한다. 단순 플래그가 아니다.
- 문서 설정 `search_division` — 레거시가 검색 시간과 서버 부하를 줄이려고 `list_order` 기준으로 N건(기본 5000)씩 끊어
  검색하는 값이다(`modules/document/document.model.php:1621-1664`, `document.admin.controller.php:59`, lang
  `about_search_division`). rhymix-ts 의 검색은 PostgreSQL 전문 검색 색인(`"searchVector" @@ plainto_tsquery`,
  `packages/document/src/document.ts:726,741`)과 cursor·offset 페이징(`document.ts:665`)이라 이 값이 줄이려는 전체 스캔이
  없다.

### Out of Scope — 의도적 차이: 레거시와 다르게 두는 동작

사용자 결정(2026-11-29, `README.md` § 사용자 결정 (2026-11-29)):

- 공지 제외: 의미는 레거시와 같게(켜짐 = 위 공지 영역에만, 꺼짐 = 일반 목록에도) 정하고 기본값도 켜짐이다. 기존 행은
  지금 화면이 유지되도록 옮긴다. 눈에 띄게 바뀌는 것은 지금 값이 켜진 게시판에서 공지가 위 영역에 나타나는 것뿐이다
  (REQ-CONT-002, `design.md` D4).
- 캡차 제공자: 레거시는 여러 제공자를 고를 수 있다(`captcha_type`). rhymix-ts 는 Turnstile 만 둔다. 저장소는
  `security.captcha.*` 하나다(REQ-CONT-020, `design.md` D7).
- EXIF 제거 기본값: 레거시 기본값은 EXIF 유지(`modules/file/file.model.php:380`)다. rhymix-ts 는 지금처럼 제거를
  기본으로 둔다. 토글은 제공한다(REQ-CONT-018, `design.md` D8).
- 업로드 설정 미설정 시 동작: 레거시는 저장된 기본값을 바로 적용한다. rhymix-ts 는 저장값이 없으면 지금 동작(MIME 허용
  목록·전역 100MB·개수·총용량 제한 없음·원본 리사이즈 없음)을 유지하고 관리자가 값을 바꾼 뒤에만 제한한다(REQ-CONT-017,
  `design.md` D8).
- 태그 구분자 기본값: 레거시 기본값은 쉼표·해시다. rhymix-ts 는 저장값이 없을 때 지금 동작과 같은 쉼표만을 기본으로
  둔다. 관리자는 해시를 더할 수 있다(REQ-CONT-022, `design.md` D14).
- 감사 기록: 레거시에는 관리자 감사 기록이 없다. rhymix-ts 는 일괄 작업도 작업당 1행으로 남긴다(REQ-CONT-025).

moai 기본값 결정(2026-11-29, `README.md` § moai 기본값 결정 (2026-11-29)):

- 모듈 분류 삭제: 레거시 `doDeleteModuleCategory`(`module.admin.controller.php:75-80`)는 분류 행만 지우고 모듈의 분류
  번호를 남긴다. rhymix-ts 는 소속 인스턴스를 미분류로 바꾼다(REQ-CONT-007, `design.md` D3).
- 모듈 복사의 전체 거부: 레거시는 mid 를 하나씩 처리한다. rhymix-ts 는 한 번의 제출을 원자적으로 처리한다
  (REQ-CONT-008, `design.md` D11).
- 휴지통 선택 일괄 처리의 부분 성공: 레거시는 실패 시 전체를 멈춘다. rhymix-ts 는 성공분을 남기고 실패 항목을 보고한다
  (REQ-CONT-015, `design.md` D9).

moai 기본값 결정(2026-11-29, 2차, `README.md` § moai 기본값 결정 (2026-11-29, 2차)) 가운데 포함으로 정한 것: 게시판 삭제
확인의 글 수 표시(REQ-CONT-003), 문서 아이콘 세트(REQ-CONT-010, 레거시가 내장한 GIF 자산 대신 rhymix-ts 기본 세트).

작성 결정(레거시와 같은 결과를 내거나, 레거시에 대응 값이 없거나, 이미 정한 요구에서 나오는 경우):

- robots 미저장 상태: 레거시 화면은 `all` 을 기본 선택으로 보이지만, rhymix-ts 는 값을 저장하지 않은 게시판·페이지가
  사이트 전역 값(`apps/web/app/layout.tsx:30`, 지금 `noindex`)을 따르게 한다. 롤아웃 때 색인 상태가 바뀌는 화면이 없도록
  하기 위해서다(REQ-CONT-002, `design.md` D1).
- 업로드 상한: 레거시는 관리자 설정만 본다. rhymix-ts 는 관리자 설정과 하드코딩 안전 상한(`mime.ts:88-97`) 중 작은 값을
  쓰고, 관리자 면제 설정도 하드코딩 상한은 면제하지 않는다. 하드코딩 상한을 보존하라는 REQ-CONT-024 와 REQ-LGP-005 에서
  나오는 결과다(`design.md` D8).
- 게시판 기능 필드의 동작 연결: REQ-CONT-001 화면에 v0.1.0 부터 있던 상담·익명·허용 상태·글·댓글 길이 제한·수정·삭제
  보호 임계값은 지금 저장 열만 있고 읽는 코드가 없다(`research.md` §2.16). 이 SPEC 은 저장만 되는 필드를 남기지 않는다.
  §2.2 #26·#27 에서 파일 설정을 동작 기준으로 격차 판정한 것과 같은 기준이고, 2026-11-29 사용자 결정(포함 필드는 저장·
  화면·동작까지)과 같은 원칙이다. 포함 결정이 난 필드도 이 필드들에 기댄다(익명 이름은 익명 모드에, 보호 개수는 보호
  규칙에). 롤아웃 영향은 `design.md` D15 표가 정한다 — 열 기본값이 지금 동작과 같거나(상담·익명 꺼짐, 허용 상태 3종 전부,
  보호 0 = 꺼짐), 개발 DB 의 기존 글·댓글이 상한보다 훨씬 작다(길이 제한 1MB·128KB, 글 최대 60바이트·댓글 0건).
- 새 게시판 기능 필드의 미저장 기본값: 레거시 기본값(`modules/board/board.model.php:50-75`)을 쓴다 — 익명 이름
  `anonymous`, 관리자 익명 면제 꺼짐, 특수 문자 정리 켜짐, 댓글 삭제 자리 남김 없음, 댓글 작성 시 글 갱신 꺼짐, 최고 관리자
  글 수정·삭제 보호 켜짐, 일수 보호 없음. 예외는 지금 받아들이는 글을 거부하게 되는 인라인 데이터 URL 상한으로, 레거시
  기본 64KB 대신 미저장 = 제한 없음이다(D8 의 "롤아웃 때 허용 범위를 좁히지 않는다"와 같은 이유). 목록 항목도 미저장이면
  지금 표시하는 6열이다. 지금 동작과 달라지는 것은 두 가지다. 특수 문자 정리는 새로 쓰는 글의 RLO·한글 채움 문자를
  지우고(거부는 없음), 댓글 작성 시 글 갱신 꺼짐은 지금 `@updatedAt` 때문에 댓글이 글의 마지막 수정 시각을 바꾸던
  부수 효과(코드 읽기, `research.md` §2.16)를 없앤다. 둘 다 레거시 기본 동작과 같다(REQ-CONT-002, `design.md` D15).
- 익명 이름 `$NUM` 계열의 해시 키: 레거시는 사이트 인증 키로 HMAC 한다(`board.controller.php:939-950`). rhymix-ts 는
  서버 비밀 값 하나로 같은 성질(회원·날짜·문서마다 안정적이고 역산 불가)을 낸다. 어떤 비밀 값을 쓸지는 run-phase 결정이다.

### Out of Scope — 레거시 화면 상태 필드 (기능 필드가 아님)

- 차단 IP·금지어 화면의 `active`(`ip`·`word`) — 어느 탭의 폼인지 알리는 숨은 값이다(`modules/spamfilter/tpl/denied_ip_list.html:43`,
  `denied_word_list.html:44`).
- 신고 문서 화면의 `type` — 확인 대화상자의 제출 표시값이다(`modules/document/tpl/declared_list.html:108,153`). 신고 취소
  동작은 REQ-CONT-012.
- 휴지통의 `is_all`·`origin_module` — 전체 비우기·선택 처리 구분과 비우기 범위다(`modules/trash/tpl/trash_list.html:11,146-147`).
  기존 비우기(범위 all·document·comment)와 REQ-CONT-015 선택 처리로 대응한다.

### Out of Scope — 다른 영역 소관

- 게시판·페이지·모듈 관리의 나머지 act(`dispPageAdminContentModify`·`dispPageAdminDelete`·`dispModuleAdminInfo`·
  `dispModuleAdminModuleSetup` 등), 레이아웃·위젯 관리 → `SPEC-LEGACY-PARITY-006`.
- 방문자 화면 act 자체의 parity(글 목록·보기·하단 목록·신고·추천 로그 등 방문자 `disp*` 화면의 구성·필드) →
  `SPEC-LEGACY-PARITY-009`. 하단 목록 설정 `use_bottom_list`·`skip_bottom_list_days`·`skip_bottom_list_for_olddoc`·
  `skip_bottom_list_for_robot` 도 009 로 넘긴다. 이 SPEC 의 관리자 설정이 적용되면서 바뀌는 방문자 경로(§2.4 목록 —
  목록·메타데이터·글 아이콘, 상담·익명 표시, 쓰기 입력 정리·길이·상태 제한, 수정·삭제 보호, 댓글 자리 남김·글 갱신,
  접근 권한, 조회 수, 신고 중복 판정, 태그 분리, 업로드·다운로드 판정, 캡차 요구)는 이 SPEC 이 고치며 009 의 범위가
  아니다.
- 메일·알림: 게시판 관리자 메일 `admin_mail`, 신고·삭제 시 작성자 통지 `message_content`·`send_message` →
  `SPEC-LEGACY-PARITY-007`.
- 포인트: 다운로드 포인트 차감·부족 시 거부, 게시판별 포인트 화면 → `SPEC-LEGACY-PARITY-002`.
- 사이트 도메인 선택 `domain_srl` → `SPEC-LEGACY-PARITY-005`(도메인).

### Out of Scope — 레거시 저장 구조·코드 이식

- 레거시 PHP 코드, 레거시 테이블 구조(`module_categories`, `document_declared_log` 등)를 그대로 옮기지 않는다
  (SPEC-LEGACY-PARITY-000 §4). 레거시 스킨 이미지 자산(문서 아이콘 GIF 포함)도 옮기지 않는다. 아이콘 세트 기능은
  REQ-CONT-010 이 rhymix-ts 기본 세트로 제공한다.

### Out of Scope — 흡수 SPEC 의 문서 정정

- `SPEC-CONTENT-PARITY-001` 디렉터리의 수정(§2.6 목록)은 이 SPEC 의 plan·run 범위가 아니다. sync 단계가 superseded
  전환과 함께 처리한다.

## 5. Acceptance Criteria

`acceptance.md` 참조. 요구사항 1건당 수용 기준 1건(AC-CONT-001~025)이고, REQ-CONT-016 은 흡수한 7건을 하위 기준
AC-CONT-016a~e 5건으로 나눈다(같은 화면의 기준끼리 합침). 영구 삭제 감사 대상(v0.1.1 의 016h)은 AC-CONT-025 에 합쳤다.
실효 수용 기준 단위는 29건으로 Tier L 상한 25를 넘는다. 사유와 합친 기준은 `acceptance.md` § 수용 기준 수와 Tier 상한에
적는다. v0.3.0 에서 범위에 든 항목은 새 기준을 만들지 않고 해당 요구의 기존 기준(AC-CONT-001·002·003·010·020) 안에
사례로 더했다. 실효 수용 기준 수는 29건 그대로다. 모든 기준은 Given-When-Then 과 구체적 검증 수단(추가할 테스트, 정의·주석을 제외한 grep 과 기대값, SQL 과 기대값,
또는 프로덕션 모드 서버 http://localhost:3000 의 브라우저 절차)을 가지며, 작성 시점 기준선을 함께 적는다.

작성 시점에 실패하는 수단이 없는 기준은 AC-CONT-024(회귀 방지) 하나다. 흡수 기준 016a~e 는 모두 REQ-CONT-025 의 감사
기록 조건이 지금 코드로 성립하지 않아 그 조건이 실패 수단이다 — 016a 는 대상 `document:<id>`·`comment:<id>`·`trash:<범위>`,
016c 는 대상 `document:<T>` 를 요구하지만 지금 `auditLogger` 는 대상 열을 빈 문자열로 쓴다(`trpc.ts:107`). 016b·016d·016e 는
여기에 더해 행 수 조건(작업당 정확히 1행)도 실패한다(항목마다 1행 + `auditLogger` 1행, `research.md` §2.8). 016a~e 의 화면
동작 부분은 런타임 확인만 남아 "작성 시점 증거 없음"이 기준선이다.

## 6. 근거 강도 (정직 고지)

- 레거시 쪽: 폼 필드는 `pages/*.json` 캡처에서 읽었다. 조회 수 옵션·작성자 차단·신고 취소·모듈 복사·파일 편집·태그
  구분자·파일 변경 기록·캡차 대상 동작·robots 값·화면 상태 필드의 의미는 레거시 소스(`/mnt/d/project/rhymix`)를 직접
  확인했다(`research.md` §3). v0.3.0 에서 게시판 기능 필드(mid 변경·목록 항목·상담·익명·특수 문자·인라인 데이터 URL·
  길이·상태·보호·자리 남김·글 갱신), 삭제 확인 글 수, 문서 아이콘, `admin_scopes`·`will_publish`·`search_division` 의 의미를
  같은 방식으로 확인했다(`research.md` §2.17). 레거시 화면을 브라우저로 열어 보지는 않았다.
- rhymix-ts 쪽: §2.3 과 `research.md` §1·§2 의 코드 사실은 v0.1.0(HEAD `14d04b2` + 작업 트리), v0.1.1(HEAD `6b929c2`)에
  이어 v0.2.0 에서 HEAD `b1ca8a0`(002 M1 반영) 기준으로 다시 확인했다. 002 M1 이 바꾼 파일(`schema.prisma`·
  `packages/point`·`routers/admin/settings.ts`)의 줄 번호는 이 HEAD 기준이다. 개발 DB(2026-11-29, 읽기 전용)에서
  스킨 행 0개, 모듈 인스턴스 2개(board `notice`·`free`, 스킨 미지정), 게시판 2행(`exceptNotice` 모두 false), 분류 0개,
  확장 변수 0개, 문서 9건(조회 수 합 0), 신고 0건, `admin_logs` 17행(대상 열 모두 빈 문자열), `fileUpload`·`fileDownload`·
  `fileOther` 값 모두 `{}`, `captcha` 키 없음을 측정했다. v0.3.0 에서 글 내용 최대 60바이트·댓글 0건·`src="data:` 를 담은 글
  0건과 `RT-%` 글 6건(id 6~11)을 다시 측정했다(`research.md` §4).
- 코드 읽기로만 확인한 것: 일괄 처리의 감사 행 수(항목 수 + 1), 직접 기록 + `auditLogger` 의 2행 이상, 보안 설정 캡차
  저장의 시크릿 평문 기록, 댓글 작성이 `@updatedAt` 으로 글의 마지막 수정 시각을 바꾼다는 것, 삭제된 댓글에 달린 대댓글이
  지금 어떻게 보이는지는 코드를 읽어 낸 추론이거나 확인하지 않은 것이다. 실행해서 확인하지 않았다(`research.md` §5).
- 미확인: `SPEC-CONTENT-PARITY-001` PASS-WITH-DEBT 7건은 2026-11-29 런타임 실측에서 **7건 모두 미확인**으로 끝났다
  (`.moai/state/collab/content-parity-001-runtime.md`). 통과도 실패도 판정하지 못했다. 막힌 원인은 개발 서버의 하이드레이션
  실패(원인 미확정)다. 7건은 "런타임 검증 필요" 상태 그대로 REQ-CONT-016 에 남기고, 검증은 프로덕션 모드 서버로 한다.
  실측이 개발 DB 에 남긴 글 6건(`documents.id` 6~11, 제목 `RT-A1`~`RT-A6`)은 2026-11-29 사용자 결정에 따라 run 착수 때
  지운다(`plan.md` M1, `research.md` §6).

## 7. 관련 SPEC

- `SPEC-LEGACY-PARITY-000`(draft, v0.3.0) — 공통 규약. 상위 규약이므로 `depends_on` 이 아니라 `related_specs` 로 둔다.
  v0.3.0 개정으로 003 의 판정 대상이 45 act 가 되었다(§2.5).
- `SPEC-LEGACY-PARITY-002`(draft) — 감사 대상 열 형식과 `auditLogger` 확장(REQ-MEMB-023, 그 plan M8)을 공유한다.
  첨부 다운로드 포인트 동작의 소관 SPEC 이다. 그 M1(HEAD `b1ca8a0`)이 이 SPEC 의 모듈 복사가 복사할 게시판 포인트 열을 만들었다.
- `SPEC-CONTENT-PARITY-001`(in-progress) — 흡수 대상. 이 SPEC 이 completed 가 되면 superseded 로 바꾼다(REQ-LGP-006).
- `SPEC-BOARD-CRUD-001`(completed, `.moai/specs/_archive/SPEC-BOARD-CRUD-001/`) — 게시판 권한 매트릭스(`permissions.ts`,
  REQ-BOARD-103)의 출처. REQ-CONT-004 가 액션과 단계를 늘린다.
- `SPEC-ADMIN-MENU-PARITY-001`(completed) — 사이드바 그룹 순서·소속(REQ-LGP-004). 이 SPEC 은 그룹 안 링크만 더한다.
- `SPEC-LEGACY-PARITY-005`·`006`·`007`·`009`(미작성) — §2.4·§4 의 인계 대상.
