# SPEC-LEGACY-PARITY-003 — research

> 판정 원본은 `.moai/reports/legacy-parity-verdicts/lgp-003-content.md`(§5 정정 포함)다. 이 문서는 SPEC 을 쓰면서
> 판정표의 핵심 주장을 다시 확인한 결과, 판정표에 없던 사실, 레거시 소스에서 확인한 동작을 기록한다.
> 확인 시점: v0.1.0 은 2026-11-28 HEAD `14d04b2` + 작업 트리, v0.1.1 은 2026-11-29 HEAD `6b929c2`,
> v0.2.0 은 2026-11-29 HEAD `b1ca8a0`(002 M1 반영: `schema.prisma`·`packages/point`·`routers/admin/settings.ts` 변경),
> v0.3.0 은 같은 HEAD `b1ca8a0` 에서 §2.16·§2.17 을 더하고 §2.10 줄 번호를 고쳤다.
> 모든 명령은 읽기 전용이다. v0.2.0 에서 이 세 파일은 커밋된 HEAD 와 작업 트리가 같다(`git status` 에 없음).
> 다른 세션이 002 M2 로 고치는 중인 `packages/auth/src/*`·`apps/web/lib/auth/config.ts` 는 읽기만 했다.
> 아래 줄 번호는 따로 적지 않으면 HEAD `b1ca8a0` 기준이다. §1 표의 일부 줄 번호는 v0.1.1 확인값을 그대로 두고
> 바뀐 것만 고쳤다.

## 1. 판정표 주장 재확인

| # | 판정표 주장 | 실행한 확인 | 관찰 결과 | 판단 |
|---|---|---|---|---|
| 1 | `Board` 에 목록·정렬·공지 열이 있으나 관리자 쓰기 경로가 없다 | `sed -n 776,822p schema.prisma`, `grep -rn "board\.update(" apps packages` (테스트 제외) | `listCount`(786)·`pageCount`·`orderTarget`(788)·`exceptNotice`(789)·`consultation`·`useAnonymous`·`updateLog`·`trashUse`·`useStatus`·`documentLengthLimit`·`commentLengthLimit`·`protect*` 4개 열. 002 M1 이 포인트 열 `pointPer*`(813-818, nullable)·`pointOverrides`(821)를 더했다. `board.update` 호출은 `boards/[mid]/feed/page.tsx:70`, `boards/[mid]/permissions/page.tsx:93` 두 곳 | 확인 |
| 2 | 모듈 편집 폼은 3필드 | `grep -no 'name="[a-zA-Z]*"' …/ModuleEditForm.tsx` | `title`(38)·`browserTitle`(46)·`description`(54) | 확인 |
| 3 | `admin.module.update` 는 layout·skin 을 받지만 폼이 보내지 않는다 | `sed -n 166,208p routers/admin/module.ts` | 입력 `title`·`browserTitle`·`description`·`layoutId`·`mobileLayoutId`·`skin`·`mobileSkin`·`menuId`·`grant`. `ModuleInstance` 만 갱신하고 `Board` 는 건드리지 않는다 | 확인 |
| 4 | 분류·확장 변수 `update` 는 라우터에만 있다 | `grep -rnE '(category\|contentExtraKey)\.(update\|reorder)' apps/web/app` (테스트 제외) | 0건. 라우터는 `category.ts:23/32/52/73`(list/create/update/delete, reorder 없음), `content-extra-key.ts:61/73/95/117/130`(list/create/update/delete/reorder) | 확인 |
| 5 | 분류·확장 변수 추가·삭제는 페이지 Server Action 이 Prisma 를 직접 쓴다 | `grep -n "assertAdminServerAction\|prisma\.…" …/categories/page.tsx …/extra-keys/page.tsx` | 분류 `create` 60·`delete` 83, 확장 변수 `create` 67·`deleteMany` 93. 각 액션 첫 줄에서 `assertAdminServerAction()`(51·79, 52·89) | 확인 |
| 6 | 문서 별칭 백엔드만 있다 | `grep -rnE 'listAliases\|setAlias' apps packages` (테스트 제외) | `routers/admin/document.ts:351`·`:392` 두 줄뿐. `apps/web/app` 0건 | 확인 |
| 7 | 신고 목록은 최신 사유 1건만 | `grep -n reason Reported*Table.tsx` | `ReportedDocumentsTable.tsx:92`, `ReportedCommentsTable.tsx:94` 의 `latestReport.reason` | 확인 |
| 8 | 휴지통에 선택 일괄 처리 없음 | `grep -nE 'type="checkbox"\|<Checkbox' apps/web/app/admin/trash/TrashClient.tsx` | 0건 | 확인 |
| 9 | 모듈 분류·복사 없음 | `grep -rliE 'modulecategor\|module_categor' apps/web/app apps/web/server schema.prisma`, `grep -rnE 'copyModule\|CopyModule\|copy-module' apps packages` | 둘 다 0건 | 확인 |
| 10 | 캡차 테스트 화면 없음 | `grep -rliE 'captcha-test\|captchaTest\|CaptchaTest' apps/web/app/admin` | 0건 | 확인 |
| 11 | 태그 구분자 백엔드만 있다 | `grep -n Tags routers/admin/settings.ts`, `grep -rnE 'getTags\|updateTags' apps/web/app` | `getTags` 1312·`updateTags` 1321(HEAD `b1ca8a0`). 화면 호출 0건 | 확인 |
| 12 | 게시판 권한은 7개 액션 × 그룹 id 목록 | `sed -n 1,80p packages/board/src/permissions.ts`, `…/permissions/page.tsx:19-27` | `list`·`view`·`write_document`·`write_comment`·`vote_log_view`·`update_view`·`consultation_read`. `access`·`manager` 0건 | 확인 |
| 13 | 판정 근거 파일 45개 | spec.md 표의 파일명을 `pages/` 아래에서 하나씩 `test -f` | 45개 모두 존재, 누락 0 | 확인 |

## 2. 판정표에 없던 사실 (SPEC 설계에 영향)

### 2.1 파일 설정은 저장만 되고 아무도 읽지 않는다

- 저장소: `SiteSetting` 키 `fileUpload`·`fileDownload`·`fileOther`(`packages/admin/src/settings.ts:300,351,1019`).
- 읽는 곳: `grep -rnE "getFile(Upload|Download|Other)Settings|'file(Upload|Download|Other)'" apps packages`
  (테스트 제외) → `routers/admin/file.ts:145,168,190`(관리자 화면 표시용)과 정의 파일뿐이다.
- 업로드 라우트(`apps/web/app/api/files/upload/route.ts:39-40`)는 `assertMimeAllowed`·`assertSizeAllowed` 만 부르고,
  그 상한은 하드코딩이다(`packages/file/src/storage/mime.ts:88-97`, 전역 100MB + MIME 별 표).
- 다운로드 라우트(`apps/web/app/api/files/[id]/download/route.ts`)는 읽기 권한 검사(`canReadAttachment`)만 한다.
  다운로드 설정(권한 정책·핫링크)은 읽지 않는다.
- 저장 필드: 업로드 = `allowedExtensions`·`maxFileSize`·`maxAttachmentsPerPost`·`imageAutoResize{width,height}`
  (`settings.ts:275-283`), 다운로드 = `downloadPermission`(`unlimited`·`member_only`·`point_deduction`)·
  `pointDeduction`·`hotlinkProtection`(`settings.ts:331-335`), 기타 = `thumbnailGenerationStrategy`·
  `storagePathStrategy`(`settings.ts:999-1004`).
- 결론: 판정표의 "대응 있음"(업로드·다운로드 설정)은 화면 기준이었다. 동작 기준으로는 격차다(spec.md §2.2 #26·#27).

### 2.2 캡차 저장소가 둘이다

- 스팸필터 캡차 화면(`/admin/settings/spamfilter/captcha`) → `admin.spamfilter.captcha.get/update` → `SiteSetting`
  키 `captcha`(`routers/admin/spamfilter.ts:38,67,79,82`). 값: `provider`(`none`·`recaptcha`·`turnstile`·`simple_math`)·
  `triggers`·`siteKey`·`secret`·`threshold`.
- 로그인·가입이 읽는 키: `security.captcha.login.enabled`·`security.captcha.signup.enabled`·
  `security.captcha.turnstile.secretKey`·`security.login.captchaThreshold`(`apps/web/lib/auth/config.ts:121-130`,
  `apps/web/lib/auth/actions.ts:115-117`), 공개 위젯 설정(`routers/public/captcha.ts:32-40`).
- `captcha` 키를 읽는 곳은 스팸필터 라우터 자신뿐이다. 개발 DB `site_settings` 에는 `captcha` 행이 없다(§4).

### 2.3 태그 구분자 설정은 저장소만 있다

- 저장: `SiteSetting` 키 `tagSettings`, 필드 `cloudDisplayCount`·`sortBy`·`delimiters`(`comma`·`hash`·`space`,
  기본 `['comma']`)(`packages/admin/src/settings.ts:1050-1059,1075-1088`). 라우터 `admin.settings.getTags/updateTags`
  (`settings.ts:1312,1321`).
- 소비처: `grep -rnE 'delimiters|separators' packages/board/src packages/tag/src packages/document/src` → 0건.
  태그 입력은 Enter·쉼표로 고정이다(`packages/board/src/components/TagInput.tsx:121`).
- `cloudDisplayCount`·`sortBy` 는 레거시에 없는 rhymix-ts 필드다. 보존한다(REQ-CONT-024).

### 2.4 스킨 체계는 렌더링에 연결되어 있지 않다

- `resolveSkin` 은 `packages/core/src/theme/skin-resolver.ts:25` 에 정의되고 `theme/index.ts:22` 에서 내보내지만,
  테스트 밖 호출처는 0건이다.
- `Skin` 모델(`schema.prisma:1164`)은 `themeId`·`moduleType`·`name`·`title`·`componentPath` 만 있고 스킨 변수
  저장소가 없다. 개발 DB `skins` 0행.
- 스킨 이름 열이 두 곳에 있다: `ModuleInstance.skin`(120행)과 `Board.skin`(782행). 레이아웃도
  `ModuleInstance.layoutId`(String, 118행)와 `Board.layoutId`(Int, 783행)로 형이 다르다. 어느 쪽이 기준인지는
  `design.md` D1·D6 이 정한다.

### 2.5 문서 조회 수가 증가하지 않는다

- `grep -rnE 'readedCount: *\{ *increment' apps packages` → 0건. `readedCount` 는 표시(`index-page.tsx:194` 등,
  `view-page.tsx:154`)와 정렬(`document.ts:686`)에만 쓰인다.
- 개발 DB `documents` 9행의 `readedCount` 합 0, 최댓값 0(§4).

### 2.6 게시판 목록의 정렬·공지·메타데이터 (v0.1.1 추가)

- 정렬: `document.ts:681-688` 의 `sortFieldMap` 은 방문자 쿼리 `parsed.sort` 만 본다. `Board.orderTarget` 은
  설치 시드(`packages/board/src/on-install.ts:24`)와 Zod 기본값(`packages/board/src/config.ts:16`)에만 나온다.
  정렬 방향 열은 없다(`grep -n orderType schema.prisma` 0건). 방향은 항상 내림차순이다.
- 공지: `document.ts:824` `if (!board.exceptNotice)` 일 때만 공지 영역을 조회한다. 일반 목록 조건은 값과 무관하게
  `isNotice: false` 다(`document.ts:845-850`). 따라서
  - 값 false(기본, 개발 DB 2행 모두) → 공지는 위 영역에만, 일반 목록에는 없음 = **레거시 켜짐(Y, 기본)과 같은 화면**
  - 값 true → 공지가 아예 보이지 않음 = 레거시에 대응하는 값이 없음
  - 레거시 꺼짐(N) → 공지가 위 영역과 일반 목록 양쪽에 보임 = rhymix-ts 에 대응하는 값이 없음
  레거시 근거: `modules/board/board.view.php:32`(`except_notice` 가 `N` 이 아니면 TRUE), `board.model.php:44`(기본
  `Y`), `modules/document/document.model.php:1463`(켜짐이면 `s_is_notice = 'N'`).
- 메타데이터: `apps/web/app/[mid]/page.tsx:35-77` `generateMetadata` 는 `moduleCode !== 'board'` 이면 `{}` 를 돌려준다.
  게시판은 `Board.name`·`Board.description` 으로 제목·설명만 낸다. 관리자 모듈 편집 폼은 `ModuleInstance` 의
  이름·설명을 바꾸므로 그 값이 메타데이터에 반영되는지는 두 행이 같을 때만 성립한다(확인하지 않음, §5).
- 검색 결과 목록 크기: 검색 모드도 `pageSize`(쿼리) 또는 `board.listCount` 를 쓴다(`document.ts:808`). 검색 전용
  크기 열은 없다.

### 2.7 보안 설정 화면의 캡차 저장이 연결되었다 (v0.1.1 추가)

- `apps/web/app/admin/settings/security/actions.ts` 가 목업이던 것을 2026-11-28 `2f30dc7` 이
  `admin.settings.updateCaptcha` 로 연결했다(`.moai/state/collab/fix-mock-actions.md` §2.2). 이 라우터는
  `security.captcha.*` 키에 쓴다(`settings.ts:910-960`, v0.1.1 의 857행에서 002 M1 변경으로 밀림).
- 결과: 캡차 설정 화면이 둘(보안 설정, 스팸필터 캡차)이고 저장소도 둘이다. 로그인·가입에 효과가 있는 쪽은 보안
  설정 화면뿐이다. 보안 설정 화면은 Turnstile 만 다루고, 스팸필터 화면은 제공자 4종을 다룬다.

### 2.8 감사 기록 위치 전수 (v0.1.1 추가, v0.2.0 에서 전수로 확장, 코드 읽기 기준)

- `protectedAdminProcedure` = `requireAdmin` → `requireAdmin2FAIfEnabled` → `auditLogger`(`apps/web/server/api/trpc.ts:130-133`).
  `auditLogger` 는 성공한 mutation 마다 1행을 쓴다(`trpc.ts:96-120`, `target: ''`, `diff` 는 `redactSensitive` 로 가림,
  가림 키 규칙 `trpc.ts:75`).
- 확인 명령: `grep -rn "adminLog.create" apps packages --include=*.ts --include=*.tsx | grep -v node_modules | grep -v '\.test\.'`
  → 35줄. 이 가운데 이 SPEC 이 다루는 작업에 걸리는 곳:

| 위치 | 프로시저 / 경로 | 기록 방식 | 1회 실행의 행 수(추론) |
|---|---|---|---|
| `spamfilter.ts:91` | `captcha.update` | 직접 1행 | 2 |
| `spamfilter.ts:145,180` | `deniedWords.add/remove` | 직접 1행 | 2 |
| `spamfilter.ts:241,276` | `deniedIps.add/remove` | 직접 1행 | 2 |
| `spamfilter.ts:331` | `rateLimit.update` | 직접 1행 | 2 (차단 설정을 이 프로시저로 만들 때만 범위) |
| `spamfilter.ts:397,432,575` | `urlBlacklist.add/remove`, `reviewQueue.review` | 직접 1행 | 2 (범위 밖, rhymix-ts 고유 기능) |
| `poll.ts:130` | `poll.create` (트랜잭션 안) | 직접 1행 `poll:<id>` | 2 |
| `poll.ts:185` | `poll.update` | 직접 1행 `poll:<id>` | 2 |
| `poll.ts:215` | `poll.delete` | 직접 1행 `poll:<id>` | 2 |
| `poll.ts:280` | `poll.config.set` (설문 스킨이 바꿀 프로시저) | 직접 1행 `poll:config` | 2 |
| `module.ts:283` | `module.bulk` | 직접 1행 `instances:<N>` | 2 |
| `routers/admin/document.ts:110` (헬퍼 `setSiteSetting` 82-120) | 문서 설정 저장(키 3개, 334-336행) | 키마다 직접 1행 `site_setting:<key>` | 4 (키 3 + 1) |
| `routers/admin/settings.ts:217` (헬퍼 `setSiteSetting` 189-227) | `updateCaptcha`(키 3~5개) 등 설정 저장 다수 | 키마다 직접 1행, `diff: { before, after: value }` | 키 수 + 1 |
| `packages/document/src/admin.ts:289` | `admin.document.bulkUpdate`(입력 100건 이하) | **항목마다** 1행 `document:<id>` | 항목 수 + 1 |
| `packages/comment/src/admin.ts:186` | `admin.comment.bulkDelete`(100건 이하) | **항목마다** 1행 `comment:<id>` | 항목 수 + 1 |
| `packages/file/src/admin.ts:556` | `admin.file.bulkDelete`(100건 이하) | **성공 항목마다** 1행 `file:<id>` | 성공 수 + 1 |
| `app/admin/pages/[instanceId]/edit/actions.ts:103` | `deletePageAction`(Server Action) | 직접 1행 `moduleInstance:<id>` | 1 (범위 밖, 이 SPEC 이 안 바꿈) |
| `app/admin/pages/[instanceId]/edit/actions.ts:56-84` | `updatePageSettingsAction`(Server Action) | 없음 | 0 |
| `categories/page.tsx:60,83`, `extra-keys/page.tsx:67,93` | 분류·확장 변수 추가·삭제(Server Action) | 없음 | 0 |

- 문서·댓글 일괄 처리는 트랜잭션 안에서 항목을 돌고, 하나라도 실패하면 예외를 던진다(`admin.ts` 의 `failedIds`). 파일
  일괄 삭제는 항목별 best-effort 다(`packages/file/src/admin.ts:524-529` `@MX:WARN`).
- 이미 쓰이는 대상 형식이 있다: `poll:<id>`, `poll:config`, `document:<id>`, `comment:<id>`, `file:<id>`, `instances:<N>`,
  `site_setting:<key>`, `moduleInstance:<id>`. REQ-CONT-025 표의 형식은 `document:`·`comment:`·`file:`·`poll:` 을 그대로 이어
  쓰고, `instances:<N>` 은 `module:<ids>` 로, `poll:config`·`site_setting:<key>` 는 `settings:<구역>` 으로 바꾼다.
- 대상 열 색인: `AdminLog.target` 은 `String` 이고 `@@index([target, createdAt])` 가 있다(`schema.prisma:241` 모델). B-tree
  색인 항목 크기 상한 때문에 대상 문자열 길이에 실질 상한이 있다. 일괄 입력의 `max(100)` 이 그 범위 안에 대상을 둔다
  (`design.md` D10). `admin.module.bulk` 의 `instanceIds` 에는 상한이 없다(`module.ts:243`).
- 따라서 위 프로시저들은 1회 실행에 2행 이상을 남긴다고 읽힌다. 개발 DB `admin_logs` 에는 이 작업들의 행이 없어(§4)
  실행으로는 확인하지 않았다(§5). AC-CONT-016b·d·e 와 AC-CONT-025 가 실행으로 확인한다.

### 2.9 이미지 업로드는 EXIF 제거·자동 회전을 항상 한다 (v0.1.1 추가)

- `packages/file/src/image-pipeline.ts:58-59`: `sharp(originalBuffer).rotate().withMetadata({ exif: {} })`. 설정을 읽지 않는다.
- 레거시 기본값: 자동 회전 켜짐, EXIF 제거 꺼짐(`modules/file/file.model.php:379-380`).
- 결론: REQ-CONT-018 의 두 토글은 새로 생기지만 기본값은 지금 동작(둘 다 켜짐)을 유지한다(spec.md §4, `design.md` D8).

### 2.10 확장 변수 기본값은 이미 저장할 수 있다

- 라우터 입력의 `varOptions` 스키마에 `defaultValue` 가 있다(`routers/admin/content-extra-key.ts:42-54`).
  `DocumentExtraKey` 열에는 기본값 열이 없고 `varOptions Json?` 안에 담긴다(HEAD `b1ca8a0` `schema.prisma:952-969`).
- 분류 모델(`DocumentCategory`, HEAD `b1ca8a0` `schema.prisma:926-949`)은 `color`·`expand`·`isDefault`·`groupIds`·`listOrder`·
  `parentId` 를 이미 갖는다. 게시판 단위 옵션 `hide_category`·`allow_no_category` 에 해당하는 열은 없고
  `Board.useCategory` 만 있다.

### 2.11 업로드 설정 기본값과 실제 업로드 범위 (v0.2.0 추가)

- 지금 업로드가 실제로 허용하는 범위(`packages/file/src/storage/mime.ts`):
  - MIME 허용 목록(`getAllowedMimes`, 55-73행): `image/jpeg`·`image/png`·`image/gif`·`image/webp`·`application/pdf`·
    `text/plain`·`text/csv`·`video/mp4`·`video/webm`·`audio/mpeg`·`audio/ogg`, 환경 변수 `ALLOW_SVG=true` 면 `image/svg+xml`.
    확장자는 보지 않는다.
  - 크기(`assertSizeAllowed`, 88-97행): 전역 100MB, MIME 별 상한(이미지 10MB, SVG 2MB, PDF·텍스트·CSV 25MB, 동영상·음성 100MB).
  - 글당 첨부 개수·총용량 판정 없음(`apps/web/app/api/files/upload/route.ts:39-40` 은 위 두 함수만 부른다).
  - 이미지 원본은 줄이지 않는다. EXIF 제거·회전 뒤 원본을 두고 썸네일 등 변형본만 만든다(`image-pipeline.ts:58-93`).
- 관리자 화면의 게터 기본값(`packages/admin/src/settings.ts:305-308`): 확장자 `jpg·png·gif·jpeg·webp`, 파일당 10MB(10485760),
  글당 10개, 리사이즈 1920×1080. 입력 검증(`settings.ts:275-283`)은 확장자 1개 이상, 파일 크기 1KB~1GB, 개수 1~100 을 요구한다.
- 따라서 게터 기본값을 그대로 적용하면 PDF·텍스트·CSV·동영상·음성 업로드가 막히고, 이미지 외 파일의 크기 상한이
  25~100MB 에서 10MB 로 줄고, 글당 11번째 첨부가 막히고, 큰 이미지 원본이 1920×1080 으로 줄어든다. 2026-11-29 사용자
  결정에 따라 미설정 기본값을 지금 동작으로 다시 정했다(`design.md` D8).
- 다운로드 게터 기본값(`settings.ts:356-358`)은 `downloadPermission: 'unlimited'`, `hotlinkProtection: false` 로
  지금 동작과 같다.
- 개발 DB 의 `fileUpload`·`fileDownload`·`fileOther` 값은 모두 `{}` 다(§4).

### 2.12 보안 설정 캡차 저장의 감사 행에 시크릿이 들어간다 (v0.2.0 추가, 코드 읽기)

- `updateCaptcha`(`routers/admin/settings.ts:910-960`)는 키마다 `setSiteSetting` 을 부르고, `setSiteSetting`(189-227행)은
  `adminLog.create({ target: 'site_setting:<key>', diff: { before, after: value } })` 를 쓴다. 키
  `security.captcha.turnstile.secretKey` 의 값이 `after` 에 그대로 들어간다. `diff` 의 키 이름(`before`·`after`)은
  `auditLogger` 의 가림 규칙과 무관하고, 이 직접 기록은 `redactSensitive` 를 거치지 않는다.
- 개발 DB 에는 `site_setting:security%` 대상 행이 없다(§4). 실제 행으로는 확인하지 않았다.
- 결론: REQ-CONT-025 의 "기록에 시크릿 없음"을 지키려면 캡차 저장 경로를 바꿔야 한다. D7 의 단일 저장 경로가 이를
  대신한다. 이 SPEC 은 공용 헬퍼 `setSiteSetting` 자체는 고치지 않는다(002 도 쓰는 헬퍼, `design.md` D10).

### 2.13 신고 생성의 중복 판정 (v0.2.0 추가)

- `reportDocument`(`packages/document/src/report.ts:53-91`)는 같은 대상(문서 또는 댓글)·같은 신고자의 행을 `resolved` 와
  무관하게 찾고(60-66행), 있으면 `DuplicateReportError` 를 던진다. 방문자 신고 라우터는 `routers/content/report.ts:9,25`
  에서 이 함수를 부른다.
- 자동 숨김 임계치: 문서는 `resolved: false` 만 센다(98-103행, 조건 101행), 댓글은 `resolved` 를 거르지 않는다(127-131행).
- 결론: 재신고 방지(`resolved = true` 로 남김)는 판정 코드를 바꾸지 않아도 성립한다. 댓글 임계치 계산은 신고 취소
  구현 때 맞춘다(`design.md` D13).

### 2.14 robots 의 전역값 (v0.2.0 추가)

- 루트 레이아웃 `generateMetadata` 가 사이트 전체에 `robots: { index: false, follow: false }` 를 낸다
  (`apps/web/app/layout.tsx:30`). 이 값을 바꾸는 설정은 없다(하드코딩).
- 그래서 지금 `/free` 응답에는 이미 `<meta name="robots" content="noindex, nofollow">` 가 있다. "robots 메타가 있다"는
  단언은 지금도 통과하므로 실패 기준선이 되지 못한다(plan-audit D-B3).
- 레거시 robots 값은 `all`·`noindex` 두 가지이고(`modules/board/tpl/board_insert.html:47-48`, 기본 선택 `all`),
  `noindex` 일 때만 `X-Robots-Tag: noindex` 헤더를 낸다(`classes/display/DisplayHandler.class.php:128-131`).

### 2.15 판정표 비고의 남은 레거시 필드 (v0.2.0 추가, plan-audit D-S1)

| 필드 | 화면 | 레거시 의미(소스) | 처리 |
|---|---|---|---|
| `target_actions[]` | 캡차 설정 | 캡차 대상 동작 `signup`·`login`·`recovery`·`document`·`comment`(`spamfilter.admin.controller.php:96-102`) | 다섯 가지 모두 REQ-CONT-020(v0.3.0, 새 셋은 기본 꺼짐) |
| `captcha_type` | 캡차 설정 | 제공자 선택 | Turnstile 만(사용자 결정, §4) |
| `board_name` | 게시판 설정 | 설정 화면에서 mid 바꾸기(`modules/board/tpl/board_insert.html:32`) | REQ-CONT-001(v0.3.0) |
| `list` | 게시판 설정 | 목록 표시 항목(같은 파일 `:194-198`) | REQ-CONT-001·002(v0.3.0) |
| `list[]` | 게시판 목록 일괄 권한 | 목록 권한 | REQ-CONT-003(이미 포함) |
| `active` | 차단 IP·금지어 | 탭 표시 숨은 값 `ip`·`word`(`denied_ip_list.html:43`, `denied_word_list.html:44`) | §4 화면 상태 필드 |
| `is_all` | 휴지통 | 전체 비우기·선택 처리 구분(`trash_list.html:11,25,37,146`) | 기존 비우기 + REQ-CONT-015 |
| `origin_module` | 휴지통 | 비우기 범위(`trash_list.html:147`) | 기존 `admin.trash.empty` 범위 |
| `type` | 신고 문서 | 확인 대화상자 제출 표시값(`declared_list.html:108,153`) | §4 화면 상태 필드, 동작은 REQ-CONT-012 |
| `is_trash` | 댓글 목록 일괄 처리 | 휴지통 이동/삭제 선택(`comment_list.html:27-28`) | REQ-CONT-013 |

### 2.16 게시판 기능 열은 저장만 되고 읽히지 않는다 (v0.3.0 추가)

- 확인 명령: `git grep -nE "\.(consultation|useAnonymous|documentLengthLimit|commentLengthLimit|protectDeleteContent|protectUpdateContent|protectDeleteComment|protectUpdateComment|useStatus)\b" HEAD -- apps packages`
  (테스트·픽스처·`node_modules` 제외) → `packages/board/src/on-install.ts:26,27,31,32` 의 설치 시드 4줄뿐이다. 같은 방식으로
  `updateLog`·`trashUse` 는 쓰인다(`packages/document/src/document.ts:440-444`, `trash.ts:94-95`).
- 열 정의(HEAD `schema.prisma:776-826` `model Board`): `consultation`·`useAnonymous` 기본 false, `useStatus` 기본
  `[PUBLIC, SECRET, TEMP]`, `documentLengthLimit` 1048576·`commentLengthLimit` 131072(바이트), `protect{Delete,Update}{Content,Comment}`
  Int 기본 0. 레거시는 보호를 체크 + 개수(`*_limit`, 기본 1)로 둔다.
- 방문자 쓰기 입력 검증은 `content: z.string().min(1)` 뿐이다(`routers/content/document.ts:160,249`, `routers/content/comment.ts:67`).
  상태는 라우터가 PUBLIC·SECRET·TEMP 3종을 모두 받는다(`routers/content/document.ts:112,161,250`).
- 특수 문자 정리·인라인 데이터 URL 판정: `git grep -nE "u202[eE]|u3164|\\p\{M\}|normalize\('NFC'\)" HEAD -- apps packages` 0건,
  `git grep -nE "data:[^ ]*url|dataUrl|inlineDataUrl" HEAD -- apps/web/server packages/document/src packages/comment/src` 0건.
- 새 필드 이름: `git grep -nE "anonymousName|anonymous_name|commentDeleteMessage|updateOrderOnComment|inlineDataUrlLimit|filterSpecialchars|protectAdminContent|protectDocumentRegdate|protectCommentRegdate" HEAD -- apps packages` 0건.
  목록 항목 `listColumns|list_config|listConfig` 0건, 메뉴 항목 갱신 `menuItem.updateMany`(`routers/admin/module.ts`) 0건.
- 목록 표: 번호·제목·작성자·작성일·조회수·추천수 6열 고정(`packages/board/src/routes/index-page.tsx:163-168`), 제목 옆에는
  댓글 수만(`:182-183`).
- 댓글 작성: 트랜잭션 안에서 `tx.document.update({ data: { commentCount: { increment: 1 } } })`(`packages/comment/src/service.ts:119-121`),
  삭제는 `deletedAt` 설정 + `decrement`(`:294-317`). `Document.lastUpdate` 는 `@updatedAt` 이므로 이 update 가 `lastUpdate` 를
  바꾼다고 읽힌다(코드 읽기, §5). `updateOrder` 는 바꾸지 않는다. "업데이트순" 정렬은 `updateOrder` 를 쓴다(`document.ts:683`).
- 댓글 상태: `CommentStatus` 는 공개 1·비밀 2 뿐이다(`packages/comment/src/types.ts:10-13`). 방문자 댓글 조회는 `deletedAt: null`
  로 거른다(`service.ts:93,201`). 삭제된 부모 아래 대댓글이 지금 어떻게 그려지는지는 확인하지 않았다(§5).
- 게시판 삭제 확인: `apps/web/components/admin/DeleteModuleButton.tsx:54` 가 "<mid> 를 삭제하시겠습니까?" 만 보인다.
- 캡차 대상: `git grep -nE "captcha\.(recovery|document|comment)" HEAD -- apps packages` 0건. 비밀번호 찾기 요청은
  `apps/web/lib/auth/actions.ts:394` `requestPasswordResetAction`, 화면은 `apps/web/app/(auth)/password-reset/page.tsx`.
- 결론: REQ-CONT-001 화면에 올라가는 기능 필드 가운데 지금 동작하는 것은 변경 기록·휴지통 사용 둘뿐이다. v0.3.0 은 나머지를
  동작에 잇는다(spec.md §4 작성 결정, `design.md` D15).

### 2.17 v0.2.0 "결정 대기" 항목의 레거시 의미 (v0.3.0 추가, `/mnt/d/project/rhymix` 읽기 전용)

| 항목 | 레거시 소스 | 레거시 의미 | rhymix-ts 쪽 대조 | 처리 |
|---|---|---|---|---|
| 문서 `icons` | `modules/document/tpl/document_config.html:25-31`, `document.admin.controller.php:57,62-75`, `document.item.php:1355-1397`(`getExtraImages`)·`:1434-1472`(`printExtraImages`), `tpl/icons/default/{new,update,secret,file,image,movie}.gif`, lang `about_cmd_pc_icon_setting`(ko.php:29) | 글 목록 제목 옆에 붙는 아이콘 이미지 세트 선택. 아이콘 종류는 비밀·새 글·수정 글·첨부(이미지·동영상 판정은 주석 처리됨). "사용 안 함"을 골라도 `default` 세트가 나온다. 새 글 기간은 기본 스킨 변수 `duration_new` 기본 12시간(`skins/default/_header.html:11-13`, `list.html:95`) | 목록 제목 옆은 댓글 수만(`index-page.tsx:182-183`) | **표시 전용 설정** → 포함, REQ-CONT-010 |
| `will_publish` | `modules/comment/comment.admin.controller.php:51-162`(`procCommentAdminChangeStatus`), `tpl/comment_list.html:29-32`, lang `published_name_list`(0 대기·1 발행 …), `comment.controller.php:504`(`use_comment_validation`) | 댓글 목록 일괄 동작으로 선택 댓글의 상태를 대기(0)·발행(1)으로 바꾸고 글의 댓글 수를 다시 센다. 대기 상태는 게시판 댓글 승인 설정과 짝 | 댓글 상태는 공개·비밀뿐, 승인 설정 없음(`packages/comment/src/types.ts:10-13`) | 새 발행 체계가 필요 → 제외, spec.md §4 |
| `search_division` | `modules/document/document.admin.controller.php:59`, `document.model.php:1621-1664`, lang `about_search_division`(ko.php:132-133) | 검색할 때 `list_order` 기준 N건(기본 5000)씩 구간을 나눠 다음 구간 링크로 넘긴다. 큰 테이블의 전체 스캔(타임아웃·부하)을 피하려는 장치 | 검색은 PostgreSQL 전문 검색 색인 `"searchVector" @@ plainto_tsquery`(`packages/document/src/document.ts:726,741`)와 cursor·offset 페이징(`:665`) | 적용 대상 없음 → 제외, spec.md §4 |
| `admin_scopes[]` | `modules/module/tpl/module_grants.html:43-46`, `module.admin.controller.php:295`, lang `admin_scopes`(module ko.php:102-105) | 모듈 관리자 회원에게 줄 권한 범위: 문서 관리·댓글 관리·모듈 설정 변경 | 관리자 화면은 사이트 관리자 역할 하나. 게시판 관리자는 REQ-CONT-004 로 방문자 쪽 전 액션 | 위임 관리자 체계가 필요 → 제외, spec.md §4 |
| 삭제 확인 글 수 | `modules/board/tpl/board_delete.html:13-14`, `board.admin.view.php:245-246` | 삭제 확인 화면에 mid·모듈 종류와 함께 글 수(`getDocumentCount`)를 보인다 | `DeleteModuleButton.tsx:54` mid 만 | 포함, REQ-CONT-003 |
| `board_name` | `board_insert.html:13,18,32`, `board.admin.controller.php:31,188`, `module/module.controller.php:507`(중복 거부)·`:557-566`(메뉴 주소 갱신) | 설정 화면에서 mid 변경. 사용 중인 mid 면 거부, 옛 mid 를 가리키던 메뉴 항목 주소를 새 mid 로 | 메뉴 항목은 `MenuItem.url` 문자열(HEAD `schema.prisma` `model MenuItem`) | 포함, REQ-CONT-001 |
| `list` | `board_insert.html:194-198`, `board.model.php:109-117`(기본 `no,title,nick_name,regdate,readed_count`)·`:146-154`(후보 16개 + 확장 변수) | 목록 표에 보일 항목과 순서 | 6열 고정 | 포함, REQ-CONT-001·002 |
| `anonymous_name`·`anonymous_except_admin` | `board_insert.html:286-295`, lang `about_anonymous_name`·`about_anonymous_except_admin`, `board.controller.php:871-873,910-950,959-1012` | 익명 모드의 이름 패턴(`$NUM`·`$DAILYNUM`·`$DOCNUM`·`$DOCDAILYNUM`, `STR`, `:1~8`, 기본 `anonymous`)과 관리 권한 회원 익명 면제(기본 N). 이름은 회원 번호(비회원은 IP)와 날짜·문서 번호를 사이트 키로 HMAC 해 만든다 | 익명 모드 열은 있으나 읽지 않음(§2.16) | 포함, REQ-CONT-001·002 |
| `filter_specialchars` | `board_insert.html:351-359`, `board.controller.php:33-47,465`, `common/functions.php:638-663` `utf8_clean` | 기본 Y. 글·댓글 제목·내용·태그에서 BOM·RLO(U+202E)·한글 채움 문자(U+3164) 제거, 결합 문자 4개 이상 연속을 3개로, NFC 정규화 | 없음 | 포함 |
| `inline_data_url_limit` | `board_insert.html:313-316`, `board.controller.php:63-72`(글)·`:487`(댓글), lang(관리자에게도 적용) | 내용 안 `src="data:…"` 가 상한(KB, 기본 64)을 넘으면 거부 | 없음. 개발 DB 에 `src="data:` 를 담은 글 0건(§4) | 포함, 미저장 = 제한 없음 |
| `comment_delete_message` | `board_insert.html:424-432`, `board.controller.php:686-700`, lang `cmd_do_not_message`·`cmd_all_comment_message`·`cmd_only_p_comment` | `no`(기본) 완전 삭제, `yes` 모든 삭제에 "삭제된 댓글" 자리 남김, `only_comment` 대댓글이 있을 때만 | soft delete 후 목록에서 사라짐 | 포함 |
| `update_order_on_comment` | `board_insert.html:327-335`, `board.controller.php:543`, lang `about_update_order_on_comment` | 댓글 작성 시 글의 수정 시각·갱신 순서를 갱신(포럼형). 기본 N | `@updatedAt` 부수 효과로 `lastUpdate` 만 바뀐다고 읽힘(§2.16) | 포함, 기본 꺼짐 |
| `protect_*_content`·`protect_*_comment` + `*_limit` | `board_insert.html:363-394`, `board.controller.php:163-174`·`:360-366`(글)·`:577-585`·`:656-664`(댓글) | 댓글 N개 이상 달린 글, 대댓글 N개 이상 달린 댓글은 수정·삭제 불가. 게시판 관리자 면제. 기본 꺼짐, limit 1 | Int 열 있으나 읽지 않음 | 포함(기존 Int 열, 0 = 꺼짐) |
| `protect_document_regdate`·`protect_comment_regdate` | `board_insert.html:396-410`, `board.controller.php:176-182,378-385,596-603,675-682` | 작성 후 N일 지난 글·댓글 수정·삭제 불가. 게시판 관리자 면제 | 없음 | 포함 |
| `protect_admin_content_update`·`_delete` | `board_insert.html:415-419`, `board.controller.php:154-161,369-376,587-594,666-673`, lang `about_protect_admin_content` | 최고 관리자가 쓴 글·댓글은 최고 관리자 외에는(게시판 관리자 포함) 수정·삭제 불가. 기본 Y | 없음 | 포함 |
| 상담 모드(기존 필드, 동작 연결) | `board.view.php:74-84,323,611` | 게시판 관리자·`consultation_read` 권한이 아니면 자기 글만(공지 제외), 비로그인은 목록·보기·쓰기 불가 | 열은 있으나 읽지 않음 | 포함(작성 결정) |
| 길이 제한·허용 상태(기존 필드, 동작 연결) | `board.controller.php:57-61,480-481`(관리자 면제), `:119-130` | 내용 크기 상한(KB), 쓸 수 있는 상태 목록 | 읽지 않음 | 포함(작성 결정) |

레거시 파일의 줄 바꿈은 CRLF 다. 위 줄 번호는 `grep -n`·`sed -n` 으로 확인한 값이다.

## 3. 레거시 소스에서 확인한 동작 (`/mnt/d/project/rhymix`, 읽기 전용)

| 주제 | 위치 | 확인한 동작 |
|---|---|---|
| 조회 수 옵션 | `modules/document/document.controller.php:1732-1790` | 값 `all`·`some`·`once`·`none`, 기본 `once`. `none` 은 즉시 종료. `all` 이 아니면 세션에 본 문서가 있을 때 증가 안 함. `once` 는 작성자 IP 와 같거나 작성자 회원 본인이면 세션에 기록만 하고 증가 안 함 |
| 신고 취소 | `modules/document/document.admin.controller.php:107-130` | `deleteDeclaredDocuments` 로 신고 상태 삭제, `prevent_redeclare` 가 `Y` 가 아니면 `deleteDocumentDeclaredLog` 로 신고 기록도 삭제 |
| 작성자·IP 차단 | `modules/comment/comment.admin.controller.php:283-315` | 삭제한 댓글의 회원 번호·IP 를 모아, 관리자(`is_admin === 'Y'`)가 아닌 회원은 `denied = Y`, `status = DENIED` 로 바꾸고 IP 는 `SpamfilterController::insertIP` 로 등록 |
| 모듈 복사 | `modules/module/module.admin.controller.php:85-232` | mid 별로 원본 설정을 복제, 끝에 `module.procModuleAdminCopyModule` after 트리거(229행 부근) |
| 복사 트리거 | `document.controller.php:4003` `triggerCopyModuleExtraKeys`, `modules/point/point.class.php:39` `triggerCopyModule` | 확장 변수와 포인트 설정이 복사된다 |
| 모듈 분류 삭제 | `module.admin.controller.php:75-80` `doDeleteModuleCategory` | 분류 행만 삭제. 모듈의 분류 번호는 그대로 |
| 파일 변경 기록 | `modules/file/file.controller.php:1121`(추가 `I`), `file.admin.controller.php:481`(삭제 `D`) | `save_changelog === 'Y'` 일 때만 `file.insertFileChangelog` |
| 파일 편집 화면 | `modules/file/tpl/file_edit.html` | 이름 폼(`file_name`, `procFileAdminEditFileName`)과 이미지 폼(`new_width`·`new_height`·`format`·`quality`, `procFileAdminEditImage`) |
| EXIF·회전 기본값 | `modules/file/file.model.php:379-380` | 자동 회전 기본 켜짐, EXIF 제거 기본 꺼짐 |
| 태그 구분자 | `modules/tag/tpl/config.html:25-36`, `tag.admin.controller.php:18-23`, `tag.model.php:22-24` | `separators[]` = `comma`·`hash`·`space`. 저장값이 없으면 쉼표·해시 체크 |
| 공지 제외 | `modules/board/board.view.php:32`, `board.model.php:44`, `document.model.php:1463` | 기본 `Y`. 켜짐이면 일반 목록에서 공지 제외 |
| 휴지통 항목 보기 | `modules/trash/trash.admin.view.php:106` | `getTrashSrl()` 을 null 에 호출해 서버 오류 |
| 캡차 대상 동작 | `modules/spamfilter/spamfilter.admin.controller.php:90-104` | 테마·크기·대상 기기(`pc`·`mobile`)·대상 동작 5종·대상 사용자(기본 `non_members`)·빈도(기본 `first_time_only`) |
| robots | `modules/board/tpl/board_insert.html:47-48`, `classes/display/DisplayHandler.class.php:128-131` | 값 `all`(기본)·`noindex`. `noindex` 면 `X-Robots-Tag: noindex` |
| 작성자·IP 차단의 IP | `modules/comment/comment.admin.controller.php:286-315` | IP 는 작성자가 관리자여도 모두 모아 `insertIP`. 관리자 제외는 회원 상태 변경에만 |

레거시 화면을 브라우저로 열어 보지는 않았다. 폼 필드는 `.moai/reports/legacy-admin-map/pages/*.json` 캡처를 쓴다.

## 4. 개발 DB 측정 (2026-11-29, `docker exec rhymix-ts-db psql -U rhymix -d rhymix_ts`, 읽기 전용)

| 질의 | 결과 |
|---|---|
| `select id, "moduleInstanceId", name, "listCount", "pageCount", "orderTarget", "exceptNotice", skin from boards` | `2\|2\|공지사항\|20\|10\|list_order\|f\|`, `3\|3\|자유게시판\|20\|10\|list_order\|f\|` |
| `select id, "moduleCode", mid, skin, "layoutId" from module_instances` | `2\|board\|notice\|<null>\|e9e0aa52-…`, `3\|board\|free\|<null>\|<null>` (페이지 인스턴스 0개) |
| `select count(*) from skins` / `document_categories` / `document_extra_keys` / `document_reports` | 0 / 0 / 0 / 0 |
| `select count(*), sum("readedCount"), max("readedCount") from documents` | `9\|0\|0` |
| `select key from site_settings` | `fileDownload`·`fileOther`·`fileUpload`·`pollConfig`·`security` 등 16개. `captcha`·`tagSettings` 없음 |
| `select count(*) filter (where target=''), count(*) from admin_logs` | `17\|17` (v0.2.0 재측정 같음) |
| `select key, value from site_settings where key in ('fileUpload','fileDownload','fileOther','captcha','tagSettings','pollConfig') or key like 'security.captcha%'` (v0.2.0) | `fileDownload\|{}`, `fileOther\|{}`, `fileUpload\|{}`, `pollConfig\|{}`. `captcha`·`tagSettings`·`security.captcha.*` 행 없음 |
| `select target, count(*) from admin_logs where target like 'site_setting:security%' group by 1` (v0.2.0) | 0행 |
| `select id, "moduleInstanceId", "exceptNotice" from boards` (v0.2.0) | `2\|2\|f`, `3\|3\|f` |
| `select action, count(*) from admin_logs group by action` | `admin.domain.setIndexModule` 11, `admin.menuItem.duplicate` 2, `admin.group.create` 2, `admin.module.create` 1, `admin.group.delete` 1 |
| `select count(*), coalesce(max(octet_length(content)),0) from documents` (v0.3.0) | `9\|60` |
| `select count(*), coalesce(max(octet_length(content)),0) from comments` (v0.3.0) | `0\|0` |
| `select count(*) from documents where content like '%src="data:%'` (v0.3.0) | `0` |
| `select id, title from documents where title like 'RT-%' order by id` (v0.3.0) | `6\|RT-A1` … `11\|RT-A6` (6행) |

이 측정은 개발 DB 하나의 상태다. 운영 DB 는 측정하지 않았다. 공지 제외 이전(D4)처럼 기존 값을 바꾸는 작업은
적용할 DB 에서 같은 질의를 다시 실행해 progress.md 에 남긴다.

## 5. 미검증 (Gaps)

- 모든 rhymix-ts 사실은 소스·DB 읽기다. 화면을 브라우저로 확인하지 않았다.
- §2.8 의 행 수(직접 기록 + `auditLogger` = 2행 이상, 일괄 처리 = 항목 수 + 1행)는 코드 읽기에서 나온 추론이다.
  실행으로 확인하지 않았다.
- §2.12 의 시크릿 평문 기록도 코드 읽기다. 개발 DB 에 해당 행이 없어 실제 행으로 확인하지 않았다.
- §2.6 의 메타데이터 반영 여부(`ModuleInstance` 와 `Board` 의 이름·설명이 어긋날 때)는 확인하지 않았다.
- `admin.module.update` 의 `grant` 처리(`module.ts:191-197`)는 `ModuleInstance` 에 `config` 객체를 쓰는데,
  `ModuleInstance.config` 는 JSON 열이 아니라 `ModuleConfig` 관계다(HEAD `schema.prisma:132`). 페이지 권한 저장이
  실제로 동작하는지는 확인하지 않았다. 가설일 뿐 결함으로 판정하지 않는다. REQ-CONT-004 구현 전에 실행으로 확인한다
  (`plan.md` M1 착수 전 실측).
- 댓글 작성이 글의 `lastUpdate` 를 바꾼다는 §2.16 의 서술은 `@updatedAt` 의미에서 나온 추론이다. 실행으로 확인하지 않았다
  (`plan.md` M1 착수 전 실측). 삭제된 부모 댓글 아래 대댓글의 지금 표시도 확인하지 않았다.
- 익명 이름의 해시 키로 어떤 서버 비밀 값을 쓸지는 정하지 않았다(run-phase).
- 업로드 라우트가 텍스트 파일을 허용하는지는 v0.2.0 에서 코드로 확인했다(`text/plain` 이 MIME 허용 목록에 있음, §2.11). 실제 업로드로는 확인하지 않았다(AC-CONT-016e 의 첨부 시드).

## 6. `SPEC-CONTENT-PARITY-001` 흡수 항목의 런타임 상태

- 원장: `.moai/reports/legacy-parity-verdicts/content-parity-001-ac-ledger.md`. acceptance 번호 기준 PASS-WITH-DEBT 는
  004·005·007·008·010·011·012 다.
- 2026-11-29 런타임 실측(`.moai/state/collab/content-parity-001-runtime.md`, moai2): **7건 모두 미확인**. 통과도 실패도
  판정하지 않았다.
  - 막힌 원인: `/mnt/d` 위 `next dev --turbopack` 에서 `GET /free/write` 첫 응답 2.1분, 로그인 후 글쓰기 화면에서
    `.ProseMirror` 0개·`[contenteditable]` 0개(Tailwind 미적용 원시 HTML). 클라이언트 컴포넌트가 하이드레이션되지
    않은 것으로 보이며 원인은 확정하지 못했다. 관리자 표(`DocumentTableClient`·`CommentTableClient`·`TrashClient`·
    `FileManagementClient`)가 같은 이유로 동작하지 않을 가능성이 높다.
  - 확인된 사실: 관리자 로그인 성공, 글쓰기 `textarea` 제출로 글 6건 생성(`documents.id` 6~11, `RT-A1`~`RT-A6`,
    게시판 `free`, PUBLIC). 댓글·첨부·태그·휴지통 0건.
  - 권고: `next build && next start` 프로덕션 모드로 띄워 같은 순서로 진행. 첨부 시드는 `/api/files/upload`
    (`uploadTargetType=document&uploadTargetId=<글 id>`).
- 번호 주의: 실측 파일은 **progress 번호**를 쓴다. 실측 파일의 AC-CPAR-005(복원) = acceptance 004, AC-CPAR-006(영구
  삭제·비우기) = acceptance 005, 007·008·010·011·012 는 같다. 이 SPEC 의 AC-CONT-016a~e 는 acceptance 번호를 쓴다.
- 실측 산출물: `.moai/state/collab/runtime001/`(스크린샷·`dev-server.log`). 실측 스크립트는 세션 스크래치에 있어
  사라질 수 있다.
- 실측이 남긴 글 6건은 2026-11-29 사용자 결정에 따라 run 착수 때 지운다(`plan.md` M1 "착수 시 정리"). v0.3.0 에서 다시
  측정한 결과 6행(id 6~11)이 그대로 있다(§4).
