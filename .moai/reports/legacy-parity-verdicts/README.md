# 레거시 parity 판정표 모음 (갭 분석 2~4단계)

- 기준: 레거시 Rhymix 2.1.41, 지도 `../legacy-admin-map/coverage.md`(관리자 133개)·`../legacy-front-map/`(방문자 76개)
- 규약: `SPEC-LEGACY-PARITY-000` v0.2.0 — 영역 001~010, 판정 단위는 고유 act, 판정은 대응 있음 / 격차 / 의도적 제외
- 작성: 002·007·008·010 은 moai3, 003·005·006·009 는 moai2, 004 는 moai. 각 초안은 moai 가 핵심 주장 4건 이상을 직접 재실행해 확인한 뒤 채택했다(2026-11-28).
- 001(사이트 제작/편집)은 `SPEC-LEGACY-PARITY-001`(completed)이 이미 판정·구현했으므로 여기 없다.

## 집계

| 영역 | 파일 | 행 | 대응 있음 | 격차 | 의도적 제외 후보 |
|---|---|---:|---:|---:|---:|
| 002 회원 | `lgp-002-member.md` | 16 | 9 | 6 | 1 |
| 003 콘텐츠 | `lgp-003-content.md` | 45 | 23 | 18 | 4 (003 SPEC 최종: 21 / 18 / 6, 아래 2026-11-29 절) |
| 004 즐겨찾기 UI | `lgp-004-favorites.md` | 3 | 2 | 0 | 0 (+ rhymix-ts 고유 개선 1) |
| 005 설정 | `lgp-005-settings.md` | 17 | 7 | 8 | 2 |
| 006 고급 (관리자 36 + 방문자 잔여 15) | `lgp-006-advanced.md` | 51 | 22 | 23 | 6 |
| 007 메일·알림 (관리자 17 + 방문자 4) | `lgp-007-mail-notify.md` | 21 | 5 | 8 | 8 |
| 008 방문자 회원 셀프서비스 | `lgp-008-member-self.md` | 20 | 4 | 16 | 0 |
| 009 방문자 게시판·문서·댓글·커뮤니케이션 | `lgp-009-board-visitor.md` | 38 | 25 | 5 | 8 |
| **합계** | | **210** | **97** | **84** | **29** |
| 010 비-UI | `lgp-010-non-ui-facts.md` | 8항목 | 사실 조사만 — 판정은 사용자 결정 | | |

판정 누락 점검: 관리자 선언 133개 중 131개가 002~007 에 있고, 나머지 2개(`dispMenuAdminSiteMap`, `dispMenuAdminSiteDesign`)는 001 소관. 방문자 76개 전부 006~009 에 있다. 중복 0.

## 사용자 결정이 필요한 것 — 의도적 제외 후보 29건

### A. 레거시에서도 폐기·차단·결함 상태인 화면 (11건) — 제외 권고

| 영역 | act | 레거시 상태 |
|---|---|---|
| 005 | `dispAdminConfigFtp` | 2.1.41 에서 폐기("사용할 수 없는 기능") |
| 005 | `dispAdminRewriteTest` | 관리자 화면이 아니라 JSON 진단 응답. Next.js 는 웹서버 rewrite 에 의존하지 않음 |
| 003 | `dispTrashAdminView` | 서버 오류(`trash.admin.view.php:106`) |
| 006 | `dispLayoutAdminEdit` | 레거시가 "레이아웃 편집 기능은 더이상 제공하지 않습니다" 로 폐기 |
| 006 | `dispLayoutAdminLayoutModify` | 템플릿 없음(`about_faceoff.html`) |
| 006 | `dispKrzipSearchForm` | 템플릿 없음(`searchForm.daumapi.html`) |
| 006 | `dispModuleSelectList` | TypeError(`escape_js`) |
| 009 | `dispBoardDeleteTrackback` | 템플릿 없음, 엮인글 기능 자체가 rhymix-ts 에 없음 |
| 009 | `dispBoardVoteLog` | 기준선에서 "사용할 수 없는 기능". 다만 rhymix-ts 권한 키 `vote_log_view` 는 존재 — 제외하면 이 키도 정리 대상 |
| 009 | `dispDocumentPreview` | "보안정책상 허용되지 않습니다" 로 차단 |
| 007 | `dispNcenterliteUnsubscribeList` | 레거시도 "개별 수신 거부 기능을 제공하지 않습니다" |

### B. 이미 결정된 대체 — 에디터 계열 (8건) — 확인만

`dispEditorAdminIndex`, `dispEditorAdminSetupComponent`, `dispPageAdminPageAdditionSetup`(003), `dispEditorComponentInfo`, `dispEditorFrame`, `dispEditorPopup`, `dispEditorSkinColorset`, `dispEditorConfigPreview`(009).
근거: SPEC-MODULE-BACKLOG-001 triage 의 editor 모듈 DROP(Tiptap 대체), `SPEC-CONTENT-PARITY-001/spec.md:71-73`.

### C. 설계 결정이 필요한 것 (10건)

| 주제 | act | 결정할 것 |
|---|---|---|
| 레이아웃·컬러셋·모바일 스킨 체계 | `dispMemberAdminDesignConfig`(002), `dispNcenterliteAdminSkinsetting`(007) | 모듈별 레이아웃·컬러셋·모바일 스킨을 들이지 않고 한 벌의 반응형으로 갈 것인가 |
| SMS·푸시 발송 | `dispAdvanced_mailerAdminSMSLog/SMSTest/PushLog/PushTest`(007) | 메일 외 발송 채널을 범위에서 뺄 것인가 |
| 수신 거부 등록 | `dispNcenterliteInsertUnsubscribe`(007) | 메일 본문 수신 거부 링크를 둘 것인가 |
| 알림 더미 생성 | `dispNcenterliteAdminTest`(007) | 개발용 도구로 보고 뺄 것인가 |
| 쉬운 설치 | `dispAutoinstallAdminIndex`, `dispAutoinstallAdminPackageDetail`(006) | 외부 패키지 설치 기능을 뺄 것인가(코드 배포 방식) |

### D. 비-UI (010 사실 조사 기준)

| 항목 | 사실 | 결정할 것 |
|---|---|---|
| DB | 레거시 2.1.41 도 MySQL 단일(`common/framework/DB.php:122`), rhymix-ts 는 PostgreSQL 단일 | (6월 보고서의 "레거시는 MySQL/MariaDB/PostgreSQL 지원"은 틀린 기록) — 판정 불필요, 사실 정정만 |
| 데이터 이전 | 레거시 XML 6종 ↔ rhymix-ts 자체 JSON 번들, 레거시 데이터를 들여오는 경로 없음 | 레거시 → rhymix-ts 이전 도구를 만들 것인가 |
| 모바일 | 레거시 모듈별 `m.skins` 6개 ↔ rhymix-ts 반응형 한 벌 | C 의 레이아웃 체계 결정과 묶임 |
| 다국어 | 레거시 12개 언어 문구 파일 ↔ rhymix-ts 는 설치 마법사 언어 목록만, `next-intl` 은 의존성만 있고 import 0건 | 화면 문구 다국어를 범위에 넣을 것인가 |
| 쉬운 설치·우편번호 | rhymix-ts 0건 | C·A 와 같은 결정 |
| 설치 마법사 | 4화면 ↔ 4단계+완료 | 판정 불필요(대응) |
| 짧은 주소 | 레거시 rewrite 수준 1/2 ↔ Next.js 동적 라우트 | 레거시 URL 형태 호환이 필요한가(옛 링크 유지) |

## 사용자 결정 (2026-11-28)

| 묶음 | 결정 | 결과 |
|---|---|---|
| A 레거시 폐기·차단·결함 11건 + B 에디터 계열 8건 | 19건 모두 **의도적 제외** 확정 | `dispBoardVoteLog` 제외에 따라 rhymix-ts 권한 키 `vote_log_view` 는 정리 후보(별도 처리) |
| C 레이아웃·컬러셋·모바일 스킨 체계 | **반응형 한 벌 유지 — 의도적 제외** | `dispMemberAdminDesignConfig`, `dispNcenterliteAdminSkinsetting` 과 판정표 비고의 `mskin`·`mlayout_srl`·`colorset` 항목 전부 제외 |
| C SMS·푸시 발송 | **범위 포함 → 격차** | 007: SMSLog / SMSTest / PushLog / PushTest |
| C 메일 수신 거부 | **범위 포함 → 격차** | 007: `dispNcenterliteInsertUnsubscribe` (+ 같은 이유로 `dispNcenterliteUnsubscribeList` 는 A 에서 제외됐으나 목록 화면은 등록 기능 설계 때 함께 검토) |
| C 쉬운 설치(외부 패키지) | **범위 포함 → 격차** | 006: `dispAutoinstallAdminIndex`, `dispAutoinstallAdminPackageDetail` |
| C 우편번호 검색 | **범위 포함 → 격차** | 006: `dispKrzipAdminConfig`(이미 격차) + 검색 기능·확장 변수 `kr_zip`. `dispKrzipSearchForm` 자체는 레거시 결함 화면이라 A 로 제외 |
| C 알림 더미 생성 | 선택되지 않음 → **의도적 제외** | 007: `dispNcenterliteAdminTest` |
| D 레거시 데이터 이전 도구 | **범위 포함** (010) | 레거시 MySQL → rhymix-ts PostgreSQL |
| D 화면 문구 다국어 | **범위 포함** (010) | `next-intl` 도입·문구 카탈로그화 |
| D 옛 URL 호환 | **범위 포함** (010) | 레거시 `index.php?mid=…&document_srl=…` 등 → rhymix-ts 주소 |

결정 반영 후 집계: 의도적 제외 **22** (A 11 + B 8 + 레이아웃 체계 2 + 알림 더미 1), 격차 **91** (84 + SMS·푸시 4 + 수신 거부 1 + 쉬운 설치 2), 대응 있음 97. 비-UI 범위 3건(데이터 이전·다국어·옛 URL) 추가.

## 사용자 결정 (2026-11-29)

`SPEC-LEGACY-PARITY-003` plan-audit 1회차(`../plan-audit/SPEC-LEGACY-PARITY-003-iter1.md`) 뒤 사용자가 정한 것. 반영 위치는 003 v0.2.0(spec·design·acceptance)과 000 v0.3.0.

| 주제 | 결정 | 반영 |
|---|---|---|
| 공지 제외(003 D4) | 레거시 의미 채택 — 켜짐 = 공지는 위 공지 영역에만, 꺼짐 = 일반 목록에도. 기본값 켜짐. 기존 행은 지금 화면이 유지되도록 옮긴다(false → true). 눈에 띄게 바뀌는 것은 지금 값이 true 인 게시판뿐이다 — 공지가 어디에도 안 보이던 화면이 위 공지 영역에 공지를 보인다(레거시에 "공지 미표시" 대응 값이 없음). 개발 DB 는 2행 모두 false 라 바뀌는 화면 없음 | 003 REQ-CONT-002, design D4 |
| 캡차(003 D7) | 저장소를 `security.captcha.*` 하나로. 스팸필터 캡차 화면이 같은 키를 읽고 쓴다. 제공자는 Turnstile 만. 기존 `captcha` 키는 로그인·가입 대상과 Turnstile 키만 비어 있는 칸에 한 번 옮기고, 나머지(다른 제공자 키·점수 기준·그 밖의 대상)는 옮기지 않으며 원래 행은 지우지 않는다(moai 가 정한 세부, 사유는 design D7) | 003 REQ-CONT-020, design D7 |
| 업로드 기본값(003 D8) | 설정이 적용되기 시작할 때 허용 범위를 좁히지 않는다. 저장값이 없으면 지금 동작(MIME 허용 목록, 전역 100MB, 글당 개수·총용량 제한 없음, 원본 리사이즈 없음, 다운로드 모두 허용)을 유지하고, 관리자가 값을 바꾼 뒤에만 제한한다. 롤아웃 전에 저장된(효과 없던) 값은 적용하지 않고 보관 키로 옮긴다(moai 가 정한 세부). EXIF 제거 기본 켜짐(지금 동작 유지), 토글 제공 | 003 REQ-CONT-017·018, design D8 |
| 영역 재배정 | 000 을 먼저 개정해 page 6 · module 2 · tag 1 = 9 act 를 006 에서 003 으로 옮긴다. 003 = 45, 006 = 37 | 000 v0.3.0 §2.3, 003 spec §2.5 |
| 태그 구분자(003 D14) | 기본값은 쉼표만(레거시 기본 쉼표·해시와 다른 의도적 차이). 관리자가 해시를 더할 수 있다 | 003 REQ-CONT-022, design D14 |
| 일괄 관리 작업의 감사 기록 | 문서·댓글·파일 일괄 처리, `module.bulk`, 설문 작업은 작업당 정확히 1행을 남기고 그 행에 대상 목록을 담는다(항목별 행을 없앰) | 003 REQ-CONT-025, design D10, AC-CONT-016b·d·e·025 |
| 결정 C 의 범위 | 2026-11-28 결정 C(반응형 한 벌 유지)는 `dispBoardAdminMobileSkinInfo`·`dispPageAdminMobileSkinInfo` 두 화면과 설정 필드 `mobile_*`·`micons` 도 덮는다 | 003 spec §2.2 #9·#41, §4 |

결정 C 범위 확인에 따른 집계 변경: 두 모바일 스킨 화면이 격차 → 의도적 제외. 의도적 제외 **24**(22 + 2), 격차 **89**, 대응 있음 97.
003 SPEC 이 판정표의 두 행을 다시 판정한 것(파일 업로드·다운로드 설정 `dispFileAdminUploadConfig`·`dispFileAdminDownloadConfig`: 저장값을 업로드·다운로드가 읽지 않아 대응 있음 → 격차, 003 spec §2.2 #26·#27)까지 반영하면 대응 있음 **95**, 격차 **91**, 의도적 제외 **24** = 210.

## moai 기본값 결정 (2026-11-29)

사용자가 "설계대로 유지"로 넘긴 영향이 작은 설계 선택. 레거시와 다르게 두며 사유는 003 design 에 있다.

| 주제 | 결정 | 레거시 | 반영 |
|---|---|---|---|
| 모듈 분류 삭제(003 D3) | 소속 게시판·페이지를 미분류로 바꾼다 | 분류 행만 지우고 모듈의 분류 번호를 남김 | 003 REQ-CONT-007 |
| 휴지통 선택 일괄 처리(003 D9) | 부분 성공 허용 — 성공분은 남기고 실패 항목을 보고 | 실패 시 전체 중단 | 003 REQ-CONT-015 |
| 모듈 복사(003 D11) | 한 번의 제출(mid 1~10개)을 원자적으로 처리 — 하나라도 실패하면 아무것도 만들지 않음 | mid 별로 처리 | 003 REQ-CONT-008 |

## 사용자 결정 (2026-11-29, 2차)

`SPEC-LEGACY-PARITY-003` plan-audit 2회차(`../plan-audit/SPEC-LEGACY-PARITY-003-iter2.md`, PASS 0.89 — 003 spec §4 "결정 대기"가
모두 제외일 때만 유효)가 남긴 열린 결정에 대한 사용자 결정. 반영 위치는 003 v0.3.0.

| 주제 | 결정 | 반영 |
|---|---|---|
| 게시판 설정 필드 | **모두 포함** — `board_name`(설정 화면에서 mid 변경), `list`(목록 항목 선택), `anonymous_name`, `anonymous_except_admin`, `filter_specialchars`, `inline_data_url_limit`, `comment_delete_message`, `update_order_on_comment`, `protect_*_limit`, `protect_admin_content_*`, `protect_document_regdate*`, `protect_comment_regdate*`. 각각 저장소·관리자 화면 필드·실제 동작 연결까지 | 003 REQ-CONT-001·002, design D15, AC-CONT-001·002 |
| 파일 미디어 변환 필드 | **의도적 제외** — `ffmpeg_*`, `ffprobe_command`, `magick_*`, `max_video_*`, `video_*`, `image_always_reencode`, `image_autoconv[gif2mp4]`, `download_short_url`. 사유: 외부 미디어 도구 의존을 들이지 않는다 | 003 spec §4, design D8 |
| 캡차 대상 동작 | **포함** — 비밀번호 찾기(`recovery`)·글 작성(`document`)·댓글 작성(`comment`). `security.captcha.*` 대상 토글로 각각 켜고 끄며 기본 꺼짐 | 003 REQ-CONT-020, design D7, AC-CONT-020 |
| 런타임 실측 잔여 글 `RT-A1`~`RT-A6` | 003 run 착수 때 개발 DB 에서 지운다 | 003 plan M1 "착수 시 정리" |

## moai 기본값 결정 (2026-11-29, 2차)

사용자가 moai 에 맡긴 나머지 항목. 레거시 의미는 레거시 소스(`/mnt/d/project/rhymix`)에서 확인했고 근거는 003 `research.md` §2.17 에 있다.

| 주제 | 결정 | 사유 | 반영 |
|---|---|---|---|
| 게시판 삭제 확인의 글 수 표시 | **포함** | 레거시 확인 화면이 글 수를 보인다(`board_delete.html:13-14`). 지금 확인 대화상자는 mid 만 보인다 | 003 REQ-CONT-003 |
| 문서 `icons` | **포함** | 레거시 의미가 표시 전용 설정이다 — 글 목록 제목 옆 새 글·수정 글·비밀·첨부 아이콘의 이미지 세트 선택(`document.item.php:1355-1472`). 새 체계 없이 목록 표시와 설정 하나로 끝난다. 레거시 GIF 자산은 옮기지 않고 rhymix-ts 기본 세트를 둔다 | 003 REQ-CONT-010 |
| `admin_scopes[]` | **제외** | 모듈별 위임 관리자의 권한 범위(문서 관리·댓글 관리·모듈 설정 변경)를 정하는 값이라 위임 관리자 권한 체계가 새로 필요하다. rhymix-ts 의 관리자 역할은 하나다 | 003 spec §4 |
| `will_publish` | **제외** | 레거시 의미는 단순 플래그가 아니다 — 댓글을 대기(0)·발행(1) 상태로 바꾸는 일괄 동작으로 댓글 승인 설정(`use_comment_validation`)과 짝이다. rhymix-ts 댓글 상태는 공개·비밀뿐이라 대기 상태를 모든 방문자 조회·댓글 수가 거르는 발행 체계를 새로 만들어야 한다 | 003 spec §4 |
| `search_division` | **제외** | 레거시가 큰 테이블의 전체 스캔을 피하려고 `list_order` 구간(기본 5000건)으로 나눠 검색하는 장치다(`document.model.php:1621-1664`). rhymix-ts 검색은 PostgreSQL 전문 검색 색인(`"searchVector" @@ plainto_tsquery`, `packages/document/src/document.ts:726,741`)과 cursor·offset 페이징이라 줄일 대상이 없다 | 003 spec §4 |

003 spec §4 "결정 대기"는 위 두 절로 모두 결정됐다. 남은 열린 결정은 없다.

## 사용자 결정 (2026-11-29, 3차) — 003 v0.3.0 반영 대기

| 주제 | 결정 | 반영 |
|---|---|---|
| 이미 저장만 되고 아무도 읽지 않던 게시판 설정(상담·익명·글 상태·글/댓글 길이 제한·댓글 수 보호)의 동작 연결 | **연결한다. 단 저장된 값이 없으면 지금 동작을 유지**(특수문자 필터 꺼짐, 댓글 작성 시 글 갱신 유지, 길이 제한 없음). 관리자가 값을 저장한 뒤부터 적용. 업로드 설정(D8)과 같은 원칙 | **미반영** — 003 v0.3.0 은 레거시 기본값(필터 켬·갱신 끔·1MB/128KB 시행)으로 쓰여 있다. 다음 세션에 manager-spec 이 REQ-CONT-002·design D15 를 고친 뒤 plan-audit 3회차 |

## 조용한 미저장(목업) 전수 조사 (moai3, 2026-11-28) — `silent-noop-scan.md`

- 확정 목업 3건: 약관 저장·삭제(`admin/members/terms/actions.ts`), 보안 화면 CAPTCHA 저장(`admin/settings/security/actions.ts`). 무쓰기 후보 16건은 본문 확인 결과 정상. → moai2 가 수리.
- 참고(새 결함 아님): 자동 로그인 신뢰 마커는 프로세스 메모리 Map(`packages/auth/src/autologin-marker.ts:22`)이라 다중 인스턴스에서 동작하지 않는다 — 이미 `@MX:WARN` 으로 기록된 알려진 제약.
- 한계: 스캐너는 `export function POST` 형태만 찾았다(화살표 함수 export 는 미검사).

## 영역 간 인계 목록

- 002 → 007·008 인계(메일 수신 동의·SMS 가입 항목은 007, 회원 기능 토글별 숨김·차단과 스크랩·저장함·내 글·내 댓글 구현은 008): `.moai/specs/SPEC-LEGACY-PARITY-002/plan.md` A.7 표가 원본이다. 007·008 SPEC 작성 때 이 표를 입력으로 쓴다.
