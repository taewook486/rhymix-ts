# SPEC-LEGACY-PARITY-003 — design

> 데이터 모델과 쓰기 경로에 관한 결정. 각 결정은 현재 상태, 권고안, 대안, 되돌리기 어려운 정도를 적는다.
> 구현 세부(함수 이름·파일 구조)는 run-phase 가 정한다. 여기서는 관찰 가능한 동작에 영향을 주는 선택만 다룬다.
> 근거 사실은 `research.md` 의 절 번호로 가리킨다. 줄 번호는 HEAD `b1ca8a0` 기준이다.
> 표기: **결정됨(사용자)** = 2026-11-29 사용자 결정, **결정됨(moai 기본값)** = 2026-11-29 moai 기본값 결정
> (`.moai/reports/legacy-parity-verdicts/README.md` 두 절에 기록), **권고** = 이 SPEC 의 작성 결정(Kickoff 에서 바뀔 수 있음).

## D1 — 게시판·페이지 설정의 저장 위치와 쓰기 경로 (REQ-CONT-001·002·003) — 권고

- 현재: 게시판 설정 열 대부분이 `Board` 에 있고(`schema.prisma:776-822`) 관리자 쓰기 경로가 없다. 이름·
  브라우저 제목·설명·스킨·레이아웃은 `ModuleInstance` 와 `Board` 양쪽에 있다(`research.md` §2.4). 관리자 편집 폼은
  `ModuleInstance` 만 바꾸고, 방문자 메타데이터는 `Board` 를 읽는다(§2.6). 페이지 설정 저장 Server Action
  (`app/admin/pages/[instanceId]/edit/actions.ts:56-84`)은 `ModuleInstance` 를 직접 쓰고 감사 기록이 없다.
- **권고**
  1. 게시판 전용 동작 값(목록 수·정렬·공지·상담·익명·변경 기록·휴지통·허용 상태·길이 제한·보호 임계값)은 `Board`
     열에 둔다. 새로 필요한 값(정렬 방향, 검색 결과 목록 수, 머리·꼬리 텍스트)도 `Board` 열로 추가한다.
  2. 게시판·페이지 공통 값(브라우저 제목, 설명, 레이아웃, 스킨, 모듈 분류, robots, 메타 키워드·설명)은
     `ModuleInstance` 를 기준으로 삼는다. 페이지는 `Board` 행이 없기 때문이다. 페이지 캐시 주기는 페이지의
     `ModuleConfig.config` JSON(이미 `pageType` 이 있음, `packages/page/src/service.ts:50-69`)에 둔다.
  3. 같은 의미의 중복 열(`Board.name`·`description`·`skin`·`layoutId`·`mobileSkin`·`mobileLayoutId`)은 이 SPEC 에서
     지우지 않는다. 저장 프로시저가 `ModuleInstance` 를 쓰고 같은 트랜잭션에서 `Board` 의 이름·설명을 맞춘다.
     방문자 메타데이터는 `ModuleInstance` 를 읽도록 바꾼다.
  4. 쓰기 경로는 관리자 tRPC 프로시저 하나(게시판 설정 저장, 페이지 설정 저장 각 1개)다. Zod 로 전체를 검증한 뒤
     한 트랜잭션에서 쓴다. 검증 실패 시 아무 값도 바뀌지 않는다. 페이지 설정 Server Action 은 이 프로시저를 서버 caller 로
     부르게 바꿔 감사 기록 1행을 얻는다(D10).
  5. 머리·꼬리 텍스트는 저장 시 기존 문서 본문과 같은 sanitize 를 거친다. 방문자 화면은 저장된 정리본만 그린다.
  6. robots 값: `all`·`noindex` 두 값과 "저장하지 않음"(null)을 둔다. 메타데이터 생성은 인스턴스 값이 있으면 그 값을
     `robots` 로 내고(`all` → 색인·추적 허용, `noindex` → 색인 금지), 없으면 `robots` 를 내지 않아 루트 레이아웃의 전역값
     (`apps/web/app/layout.tsx:30`, 지금 `index: false, follow: false`)이 그대로 쓰인다. Next.js 메타데이터는 하위 경로가 낸
     같은 필드가 상위 값을 대신한다. 기존 행은 모두 null 로 시작하므로 롤아웃 때 색인 상태가 바뀌는 화면이 없다.
     설정 화면은 세 상태(사이트 기본값 따름·허용·금지)를 보인다.
- 대안: 모든 설정을 `ModuleConfig.config` JSON 하나로. 페이지·게시판을 한 형태로 다룰 수 있으나 목록 조회가 이미
  `Board` 열을 읽고 있어(`document.ts:808,824`) 이중 경로가 생긴다. robots 기본값을 레거시처럼 `all` 로 두는 대안은
  롤아웃 순간 모든 게시판을 색인 허용으로 바꾼다.
- 되돌리기: 열 추가는 가산적이다. 중복 열 제거는 하지 않으므로 되돌릴 것이 없다.

## D2 — 분류·확장 변수의 쓰기 경로 (REQ-CONT-009·025) — 권고

- 현재: 추가·삭제는 페이지 Server Action 이 Prisma 를 직접 쓴다(`categories/page.tsx:60,83`, `extra-keys/page.tsx:67,93`).
  감사 기록이 없다. 라우터 `update`·`reorder` 는 호출처가 없다.
- **권고**: 화면의 모든 생성·수정·순서 변경·삭제가 `admin.category.*`·`admin.contentExtraKey.*` 를 거친다.
  Server Action 이 남는다면 Prisma 대신 서버 caller 로 라우터를 부른다(가드·감사가 라우터 한 곳에 모인다).
  `admin.category` 에 순서 변경 프로시저가 없으므로 추가한다.
- 게시판 단위 옵션 `hide_category`·`allow_no_category` 는 `Board` 열로 추가한다. 기존 `Board.useCategory` 는 유지한다.
- 확장 변수 기본값은 이미 `varOptions.defaultValue` 로 저장된다(`research.md` §2.10). 새 열을 만들지 않는다.
- 되돌리기: 쓰기 경로 교체는 코드 변경뿐이다.

## D3 — 모듈 분류 저장소 (REQ-CONT-007) — 결정됨(moai 기본값)

- 현재: 저장소 없음(`research.md` §1 #9).
- **결정**: 사이트 범위의 분류 모델(id·사이트·제목·순서)을 새로 만들고 `ModuleInstance` 에 nullable 외래 키를 둔다.
  분류 삭제 시 외래 키는 `SET NULL` 로 둔다(소속 인스턴스는 미분류가 됨). 레거시는 분류 번호를 남기지만(가리키는
  분류가 없는 번호가 남는다) 의도적 차이로 기록한다(spec.md §4). 2026-11-29 moai 기본값 결정.
- 대안: 분류를 `SiteSetting` JSON 배열로. 필터·정렬에 조인을 쓸 수 없어 목록 필터(REQ-CONT-007)가 어렵다.
- 되돌리기: 새 테이블·새 열이라 롤백 마이그레이션으로 지울 수 있다.

## D4 — 공지 제외 값의 의미 대응 (REQ-CONT-002) — 결정됨(사용자)

- 현재(`research.md` §2.6): `Board.exceptNotice` 기본 false(`schema.prisma:789`). false 의 화면은 레거시 켜짐(Y, 기본)과
  같고, true 의 화면(공지가 어디에도 안 보임)은 레거시에 없다. 레거시 꺼짐(N, 일반 목록에도 공지)은 rhymix-ts 에 없다.
- **결정**(2026-11-29 사용자): 열 이름은 그대로 두고 의미를 레거시와 같게 정한다 — true = 공지는 위 영역에만,
  false = 위 영역과 일반 목록 양쪽. 열 기본값을 true 로 바꾼다. 기존 행은 지금 보이는 화면을 최대한 지키도록 옮긴다.

  | 기존 값 | 지금 화면 | 이전 후 값 | 이전 후 화면 | 바뀌는가 |
  |---|---|---|---|---|
  | false | 공지는 위 영역에만 | true | 공지는 위 영역에만 | 바뀌지 않음 |
  | true | 공지가 어디에도 안 보임 | true | 공지는 위 영역에만 | **바뀜** — 위 영역에 공지가 나타난다 |
  | (새 게시판) | 공지는 위 영역에만(기본 false) | 기본 true | 공지는 위 영역에만 | 바뀌지 않음 |

  "공지 미표시" 화면은 레거시에 대응 값이 없어 보존할 방법이 없다. 그래서 기존 true 행만 화면이 바뀐다. 관리자가
  새로 false 를 저장하면 공지가 일반 목록에도 함께 보인다(새로 생기는 화면).
- 근거 측정: 개발 DB 2행 모두 false(`research.md` §4) — 개발 DB 에서는 바뀌는 화면이 없다. 이 열을 바꾸는 화면이
  지금까지 없었으므로 true 행은 설치 시드 외 경로로만 생길 수 있다. 다른 DB 에 적용하기 전에
  `select count(*) filter (where "exceptNotice"), count(*) from boards` 를 실행해 progress.md 에 남긴다(바뀌는 게시판 수).
- 대안: 새 열(예: 공지 반복 여부)을 만들고 기존 열을 폐기. 의미는 분명하지만 열이 하나 더 생기고 기존 열의 소비처
  (`document.ts:824`)를 함께 옮겨야 한다.
- 되돌리기: 데이터 변경이 있다. 롤백은 값을 true → false 로 되돌리고 기본값을 false 로 바꾼다. 원래 true 였던 행은 이전
  뒤 true 와 구별되지 않으므로, 이전 전 true 행의 id 목록을 progress.md 에 함께 남긴다. 소비 코드도 함께 되돌린다.

## D5 — 조회 수 증가 (REQ-CONT-010) — 권고

- 현재: 증가 코드 없음(`research.md` §2.5).
- **권고**: 문서 보기 화면을 서버에서 그릴 때 한 번 판정한다. "브라우저 세션당 1회"는 서명된 쿠키에 본 문서 id
  목록(상한 있음, 레거시도 세션 크기를 제한)을 두어 판정한다. 로그인 여부와 무관하게 같은 방식이다. `once` 의 작성자
  판정은 회원 번호 일치 또는 작성 IP 일치다(레거시 1755-1772행).
- 증가는 원자적 `increment` 로 한다. 같은 요청 안의 중복 렌더(메타데이터 생성 등)가 두 번 세지 않도록 판정 지점은
  하나다.
- 설정 저장: 기존 `document.config.*` 키 묶음에 `document.config.viewCountOption` 을 더한다. 기본 `once`. 문서 설정 저장은
  지금 키마다 감사 행을 직접 쓰므로(`routers/admin/document.ts:82-120` `setSiteSetting`) D10 에 따라 1행으로 바꾼다.
- 대안: 세션 저장소(DB)에 기록. 쿠키보다 정확하지만 조회마다 쓰기가 생긴다.
- 되돌리기: 쿠키·설정 키만 추가한다.

## D6 — 스킨 등록과 스킨 변수 저장 (REQ-CONT-005) — 권고

- 현재: `Skin` 행 0개(`schema.prisma:1164`), 스킨 변수 저장소 없음, 렌더링이 스킨을 읽지 않음(`research.md` §2.4).
- **권고**
  1. 기본 스킨을 모듈 형식별(board·page·poll)로 하나씩 등록한다. 스킨이 선언하는 변수 목록(이름·형식·기본값)은
     스킨 정의에 둔다. 기본 페이지 스킨은 `display_title`(기본 켜짐)을 선언한다.
  2. 인스턴스가 고른 스킨 이름은 `ModuleInstance.skin` 을 기준으로 한다(D1). 스킨 변수 값은 인스턴스의
     `ModuleConfig.config` 안 스킨 변수 객체에 둔다. 스킨을 바꾸면 새 스킨이 선언하지 않은 변수 값은 버린다.
  3. 설문 모듈 스킨은 사이트 설정 `pollConfig` 에 스킨 이름을 더한다. 저장은 `admin.poll.config.set` 을 거친다
     (`poll.ts:265-293`, 직접 기록은 D10 에서 제거).
  4. 방문자 렌더링은 `resolveSkin` 으로 컴포넌트를 고른다. 스킨이 없거나 해석되지 않으면 지금 화면(기본 스킨)과 같게
     그린다.
- 컬러셋·모바일 스킨은 사용자 결정 C 로 제외(spec.md §4).
- 되돌리기: 등록 행·설정 키 추가뿐이다.

## D7 — 캡차 저장소 단일화 (REQ-CONT-020·021) — 결정됨(사용자)

- 현재(`research.md` §2.2·§2.7·§2.12): 스팸필터 화면 → `captcha` 키(아무도 읽지 않음, 값 `provider`·`triggers`·
  `siteKey`·`secret`·`threshold`, `spamfilter.ts:38-89`). 보안 설정 화면 → `security.captcha.*`(로그인·가입이 읽음,
  `admin.settings.updateCaptcha` `settings.ts:910-960`). 보안 설정 저장은 키마다 `setSiteSetting` 을 불러 키마다 감사 행을
  직접 쓰고, 그 `diff` 에 저장값을 그대로 넣는다(`settings.ts:189-227`) — 시크릿 키도 평문으로 들어간다고 읽힌다.
- **결정**(2026-11-29 사용자): 저장소는 `security.captcha.*` 하나다. 스팸필터 캡차 화면은 같은 키를 읽고 쓴다.
  레거시 필드(테마·크기·대상 기기·대상 사용자·빈도)와 대상 동작 5종(로그인·가입·비밀번호 찾기·글 작성·댓글 작성, 각각
  켜짐/꺼짐, 저장값이 없으면 꺼짐)을 같은 키 묶음에 둔다. 제공자는 Turnstile 만 보인다 — 검증 코드가 Turnstile 만 다루기
  때문이다.
- 검증 지점(v0.3.0 추가): 로그인·가입은 지금 경로(`lib/auth/config.ts:121-130`, `lib/auth/actions.ts:115-117`)를 대상 사용자·
  빈도 판정까지 넓힌다. 비밀번호 찾기는 재설정 요청(`lib/auth/actions.ts:394` `requestPasswordResetAction`)에서, 글·댓글은
  작성 프로시저(`routers/content/document.ts`·`comment.ts` 의 create)에서 검증한다. 화면 쪽 위젯 표시 여부는 공개 캡차 설정
  (`routers/public/captcha.ts:32-40`)이 새 대상 토글을 함께 내도록 넓힌다(시크릿은 내지 않음). 대상 사용자 "비회원만"은
  로그인한 회원을 검증 없이 통과시키고, 빈도 "세션당 1회"는 같은 브라우저 세션에서 한 번 통과한 대상 동작을 다시 묻지
  않는다(판정 저장 방식은 run-phase 결정, D5 의 서명 쿠키와 같은 방식 권고).
- 저장 경로: 두 화면이 하나의 저장 프로시저를 쓴다(보안 설정의 `updateCaptcha` 를 넓히거나 공용 프로시저로 모은다,
  run-phase 결정). 키마다 감사 행을 쓰는 `setSiteSetting` 대신 한 번의 저장이 감사 기록 1행(`settings:spamfilter.captcha`)
  만 남기고, 그 행의 `diff` 는 시크릿을 가린다(D10). 빈 시크릿 입력은 "기존 값 유지"다(지금 보안 설정 규칙과 같음).
- 기존 `captcha` 키와 `triggers` 의 처리 — **선택: 옮길 수 있는 값만 한 번 옮기고 나머지는 버린다(원래 행은 지우지 않음)**.
  1. 첫 저장 또는 마이그레이션 때 `captcha` 행이 있으면 한 번 읽는다.
  2. `triggers` 에 `login`·`signup` 이 있으면 `security.captcha.login.enabled`·`security.captcha.signup.enabled` 가 비어
     있을 때만 true 로 옮긴다. 이미 값이 있으면 보안 설정 쪽이 이긴다.
  3. `provider` 가 `turnstile` 이면 `siteKey`·`secret` 을 비어 있는 `security.captcha.turnstile.*` 에만 옮긴다.
  4. 그 밖의 값 — `recaptcha`·`simple_math` 제공자의 키, `threshold`(점수 기준은 Turnstile 에 없음), `triggers` 의
     `login`·`signup` 외 값 — 은 옮기지 않는다. 검증할 코드가 없어 옮겨도 아무 동작을 만들지 않고, 적용되는 것처럼
     보이는 값이 화면에 남으면 운영자를 속이기 때문이다.
  5. 원래 `captcha` 행은 지우지 않고 더 읽지도 않는다. 비밀번호 찾기·글·댓글 대상은 v0.3.0 에서 범위에 들어왔지만
     (2026-11-29 사용자 결정, 기본 꺼짐) 옛 행의 `recovery`·`document`·`comment` 는 옮기지 않는다. 옛 행은 효과가 없던
     값이고, 옮기면 기본 꺼짐 결정과 어긋나 롤아웃 순간 글·댓글 작성에 캡차가 생긴다. 옮긴 결과(옮긴 키 목록, 시크릿은
     값 없이 "옮김"만)를 progress.md 에 남긴다.
  - 근거 측정: 개발 DB 에는 `captcha` 행이 없다(`research.md` §4) — 개발 DB 에서는 옮길 것이 없다.
- 비밀 키는 화면·감사 기록·응답 어디에도 평문으로 내보내지 않는다(REQ-CONT-025).
- 대안(채택 안 함): 스팸필터 화면을 없애고 보안 설정 화면으로 모은다. 레거시 메뉴 위치(스팸필터 아래)와 달라지고
  사이드바·탭 구성이 바뀐다. 기존 값을 모두 버리는 대안은 turnstile 키를 스팸필터 화면에만 넣어 둔 운영자의 값을 잃는다.
- 되돌리기: 원래 키를 지우지 않으므로 되돌릴 수 있다.

## D8 — 파일 설정의 적용 (REQ-CONT-017·018·019, 002 와의 경계) — 결정됨(사용자) + 권고

- 현재: 저장만 되고 업로드·다운로드가 읽지 않는다(`research.md` §2.1). 이미지 EXIF 제거·자동 회전은 항상 켜짐(§2.9).
  기존 게터의 기본값(`packages/admin/src/settings.ts:305-308`: 확장자 `jpg·png·gif·jpeg·webp`, 파일당 10MB, 글당 10개,
  리사이즈 1920×1080)은 지금 실제 업로드보다 좁다(§2.11). 관리자 화면은 이 값을 보여 주지만 아무것도 제한하지 않는다.
- **결정(2026-11-29 사용자) — 미설정 = 지금 동작**: 업로드 설정이 적용되기 시작할 때 허용 범위를 좁히지 않는다.
  제한은 관리자가 값을 바꾼 뒤에만 생긴다. 항목별 미설정 동작:

  | 설정 | 미설정일 때 | 지금 동작과의 관계 |
  |---|---|---|
  | 허용 확장자 | 확장자 판정을 하지 않는다(MIME 허용 목록만) | 같음 — 지금은 MIME 11종(이미지 4·PDF·텍스트·CSV·동영상 2·음성 2, `ALLOW_SVG` 시 SVG)만 본다 |
  | 파일당 최대 크기 | 100MB(전역 안전 상한) | 같음 — MIME 별 상한(이미지 10MB·문서 25MB·동영상·음성 100MB)은 그대로 |
  | 글당 첨부 개수 | 제한 없음 | 같음 |
  | 글당 첨부 총용량 | 제한 없음 | 같음 |
  | 이미지 최대 너비·높이 | 원본을 줄이지 않음 | 같음 — 지금은 원본을 그대로 두고 변형본(썸네일 등)만 만든다 |
  | 다운로드 권한 | 모두(첨부 읽기 권한이 있는 사람) | 같음 |
  | 핫링크 차단 | 꺼짐 | 같음 |
  | EXIF 제거·자동 회전 | 켜짐 | 같음 |

  관리자 화면의 표시값도 바뀐다 — 지금 보이는 "jpg 외 4종·10MB·10개·1920×1080"이 사라지고 "제한 없음(기본 허용 형식
  전체)"·"100MB"처럼 실제 적용 상태가 보인다. 화면에서 값을 지우면 다시 미설정으로 돌아간다. 게터의 기본값과 입력
  검증(지금 확장자 1개 이상·개수 1~100 필수)은 미설정을 나타낼 수 있게 바뀐다.
- **롤아웃 전 저장값**: 다른 DB 에는 설정이 효과 없던 기간에 저장한 `fileUpload`·`fileDownload` 값이 있을 수 있다.
  이 값을 그대로 적용하면 롤아웃 순간 허용 범위가 좁아질 수 있어 결정 취지(관리자가 값을 바꾼 뒤에만 제한)에 어긋난다.
  그래서 마이그레이션은 이전 값을 적용 대상에서 빼고 읽지 않는 보관 키로 옮긴 뒤(값은 보존) 적용 값을 미설정으로
  시작한다. 적용 전에 `select key, value from site_settings where key in ('fileUpload','fileDownload')` 를 실행해 결과를
  progress.md 에 남긴다. 개발 DB 는 두 값 모두 `{}` 라(`research.md` §4) 옮길 것이 없다.
- **권고** — 적용 방식
  1. 업로드 판정 순서: 확장자 허용 목록 → 파일 크기(관리자 설정과 하드코딩 안전 상한 중 작은 값) → 대상 문서의 첨부
     개수 → 대상 문서의 첨부 총용량. 관리자 면제는 "관리자는 파일 크기 제한 없음" 설정이 켜졌을 때 관리자 설정 값만
     면제하고, 하드코딩 안전 상한(`mime.ts:88-97`)은 면제하지 않는다.
  2. 이미지 처리: 리사이즈 한도·초과 시 동작(리사이즈/거부)·형식 유지·형식 자동 변환·품질·변환 생략 크기는 업로드 이미지
     처리 단계가 읽는다. EXIF 제거·자동 회전 토글의 기본값은 켜짐이다(결정됨, spec.md §4).
  3. 다운로드: 읽기 권한 검사(`can-read-attachment.ts`) 뒤에 다운로드 권한 정책(모두/회원만)과 외부 링크 판정(핫링크
     차단, 허용 확장자·허용 사이트), 인라인 표시 확장자, 멀티미디어 직접 다운로드를 적용한다. 포인트 차감 정책
     (`point_deduction`)과 포인트 부족 거부는 `SPEC-LEGACY-PARITY-002` 소관이라 여기서 동작을 만들지 않는다.
  4. 검색 엔진 색인 허용 확장자는 다운로드 응답의 `X-Robots-Tag` 로 표현한다.
  5. 파일 변경 기록: 켜졌을 때만 첨부 추가·삭제마다 1행(시각·파일·크기·종류)을 새 테이블에 남긴다.
  6. 파일 편집(REQ-CONT-019): 이름 변경은 표시 이름만 바꾼다. 이미지 편집은 원본을 대체하고 크기·치수를 다시 기록한다.
- 제외 필드(2026-11-29 사용자 결정, spec.md §4): 동영상·외부 미디어 도구 필드(`ffmpeg_*`·`ffprobe_command`·`magick_*`·
  `max_video_*`·`video_*`·`image_always_reencode`·`image_autoconv[gif2mp4]`)와 `download_short_url` 은 저장소·화면을 만들지
  않는다. 외부 도구 의존을 들이지 않기 위해서다.
- 되돌리기: 설정 필드·테이블 추가는 가산적이다. 보관 키로 옮긴 이전 값은 지우지 않으므로 되돌릴 수 있다.

## D9 — 휴지통 선택 일괄 처리의 부분 실패 (REQ-CONT-015) — 결정됨(moai 기본값)

- **결정**: 선택 항목(100건 이하)을 하나씩 처리하고 항목별 결과(성공/실패 사유)를 돌려준다. 성공한 항목은 되돌리지
  않는다. 화면은 "N건 성공, M건 실패"와 실패 항목 목록을 보인다. 레거시는 실패 시 전체 중단이지만, 휴지통 복원·삭제는
  항목 간 의존이 없어 부분 성공이 운영자에게 더 유용하다. 2026-11-29 moai 기본값 결정.
- 감사 기록은 성공한 항목만 대상 열에 담아 1행(REQ-CONT-025 `document:`·`comment:` 다중 형식). 성공이 0건이면 행을
  남기지 않는다.

## D10 — 감사 기록: 대상 열, 작업당 1행 (REQ-CONT-016·025) — 결정됨(사용자: 일괄 1행) + 권고

- 현재: `auditLogger` 가 모든 관리자 tRPC mutation 에 `target: ''` 로 1행(`trpc.ts:96-120`). 여기에 직접 기록을 더하는
  곳이 있다(`research.md` §2.8 전체 목록). Server Action 의 Prisma 직접 쓰기는 0행.
- **권고 — 대상 공급**: `SPEC-LEGACY-PARITY-002` plan M8 과 같은 계약을 쓴다 — 프로시저가 자기 대상을 공급하면
  `auditLogger` 가 그 값을 쓰고, 공급하지 않으면 지금처럼 빈 문자열이다. 대상 문자열은 공용 형식 함수 하나로 만든다.
  두 SPEC 중 먼저 실행되는 쪽이 이 확장을 만들고, 나중 쪽은 재사용한다. 결과가 "바뀐 것 없음"이면(일괄 처리 성공 0건 등)
  행을 남기지 않을 수 있도록 같은 경로로 알린다.
- **결정(사용자) — 일괄 작업은 작업당 정확히 1행**: 항목마다 행을 쓰는 일괄 처리는 항목별 직접 기록을 없애고,
  `auditLogger` 의 1행이 대상 목록(`document:1,2,3` 등)을 담게 한다. 항목별 세부(이동한 게시판, 바꾼 상태 등)는 그 행의
  `diff` 에 둔다.
- 범위 프로시저별 처리:

  | 위치 | 지금 | 이 SPEC 이후 |
  |---|---|---|
  | 문서 일괄 처리 `admin.document.bulkUpdate` → `packages/document/src/admin.ts:289` | 항목마다 1행 + `auditLogger` 1행 | 1행, `document:<ids>` |
  | 댓글 일괄 삭제 `admin.comment.bulkDelete` → `packages/comment/src/admin.ts:186` | 항목마다 1행 + 1행 | 1행, `comment:<ids>` (휴지통 이동 추가 시 같은 규칙) |
  | 파일 일괄 삭제 `admin.file.bulkDelete` → `packages/file/src/admin.ts:556` | 성공 항목마다 1행 + 1행 | 1행, 성공한 `file:<ids>` |
  | 모듈 일괄 처리 `admin.module.bulk` (`module.ts:283`) | 직접 1행(`instances:N`) + 1행 | 1행, `module:<ids>` |
  | 설문 생성·수정·삭제 (`poll.ts:130,185,215`) | 직접 1행(`poll:<id>`) + 1행 | 1행, `poll:<id>` |
  | 설문 설정 `admin.poll.config.set` (`poll.ts:280`) | 직접 1행(`poll:config`) + 1행 | 1행, `settings:poll.config` |
  | 문서 설정 저장 (`routers/admin/document.ts:82-120`) | 키마다 1행 + 1행 | 1행, `settings:document.config` |
  | 캡차 저장 (`settings.ts:189-227` 경유) | 키마다 1행(시크릿 평문) + 1행 | 1행, `settings:spamfilter.captcha`, 시크릿 가림 |
  | 스팸필터 캡차·금지어·차단 IP 등록·삭제 (`spamfilter.ts:91,145,180,241,276`) | 직접 1행 + 1행 | 1행 — 캡차 `settings:spamfilter.captcha`, 금지어 등록·삭제 `spamfilter:denied-word`, 차단 IP 등록·삭제 `spamfilter:denied-ip` |
  | 게시판 기본 설정 저장(mid 변경·메뉴 항목 주소 변경 포함, D15) | 경로 없음 | 1행, `board:<id>` |
  | 페이지 설정 Server Action (`pages/[instanceId]/edit/actions.ts:56-84`) | 0행 | 1행, `module:<id>` |
  | 분류·확장 변수 Server Action (`categories/page.tsx`, `extra-keys/page.tsx`) | 0행 | 1행(라우터 경유, D2) |
  | 영구 삭제 `admin.trash.purge/empty`, `admin.document.deleteTemp` | 1행(대상 빈 문자열) | 1행, `document:<id>` / `trash:<범위>` |

  차단 설정 저장을 기존 `admin.spamfilter.rateLimit.update` 를 넓혀 만들면 `spamfilter.ts:331` 도 같은 규칙으로 바꾼다.
  손대지 않는 프로시저 — 스팸필터 요청 제한(따로 고치지 않는 경우)·URL 차단 목록·검토 큐(`spamfilter.ts:331,397,432,575`),
  메뉴·약관·가져오기·내보내기·알림 설정·애드온 — 의 직접 기록은 그대로 둔다(소급 정리 없음).
- 헬퍼 주의: 같은 이름의 `setSiteSetting` 이 두 곳에 있다. `routers/admin/settings.ts:189` 의 것은 002 의 회원 설정 저장도
  쓰는 공용 헬퍼다. 헬퍼 자체의 직접 기록을 지우면 002 소관 프로시저의 기록도 바뀌므로 이 SPEC 은 이 헬퍼를 고치지 않고,
  캡차 저장이 기록 없는 쓰기 경로를 쓰게 한다. 이 헬퍼의 직접 기록 정리는 002 와 함께 정할 일로 남긴다(`plan.md` A.2).
  `routers/admin/document.ts:82` 의 것은 그 파일 안의 비공개 함수(export 없음)로 문서 설정 저장(`:334-336`)만 쓴다. 이 SPEC 이
  문서 설정 저장을 1행으로 바꿀 때 함께 고쳐도 다른 소비처가 없다.
- 대상 길이: `AdminLog.target` 에 색인이 있다(`@@index([target, createdAt])`). PostgreSQL B-tree 색인 항목에는 크기 상한이
  있어 대상 문자열이 지나치게 길면 행 쓰기가 실패한다. 그래서 선택 일괄 작업은 100건 이하만 받고(문서·댓글·파일은 이미
  `max(100)`, `admin.module.bulk` 와 새 일괄 작업에 같은 상한을 더한다), 범위 작업인 휴지통 비우기는 대상에 범위
  (`trash:<all|document|comment>`)만 쓰고 지운 id 목록은 `diff` 에 둔다.
- 비밀 값: `auditLogger` 의 가림 규칙(`SENSITIVE_KEY_PATTERN = /password|secret|token|key/i`, `trpc.ts:75`)은 키 이름에
  `secret`·`key` 가 든 필드를 가린다. 캡차 입력 필드 이름이 이 규칙에 걸리는지 테스트로 확인한다.
- 되돌리기: 미들웨어 확장은 공급하지 않는 프로시저의 기록을 바꾸지 않는다(회귀 테스트로 확인). 항목별 기록 제거는
  감사 기록의 세분도를 바꾼다 — 사용자 결정에 따른 의도된 변경이다.

## D11 — 모듈 복사 (REQ-CONT-008) — 결정됨(moai 기본값)

- **결정**: 한 번의 제출(mid 1~10개)을 한 트랜잭션으로 처리한다. 먼저 모든 mid 의 형식·중복(사이트 안, 그리고 제출
  목록 안)을 검사하고 하나라도 실패하면 아무것도 만들지 않는다. 2026-11-29 moai 기본값 결정.
- 복사 대상: `ModuleInstance` 설정 열, `ModuleConfig`(권한·스킨 변수·페이지 본문 설정), 게시판이면 `Board` 의 설정 열
  (포인트 금액 열 `pointPer*`·`pointOverrides` 포함, 002 M1 `schema.prisma:813-821`)과 확장 변수 정의, 페이지면 본문.
  복사하지 않는 것: 문서·댓글·분류·첨부·피드 설정 외의 콘텐츠.
- 피드 설정(`Board.feedConfig`)은 설정이므로 복사한다.
- 메뉴 연결(`menuId`)은 복사하지 않는다. 새 인스턴스가 기존 메뉴 항목을 가리키면 메뉴가 두 인스턴스를 같은 항목으로
  가리키게 된다.

## D12 — 권한 단계와 게시판 관리자 (REQ-CONT-004) — 권고

- 현재: `Board.permissions` JSON = 액션 → 그룹 id 배열(`packages/board/src/permissions.ts`). 페이지는
  `module.update` 의 `grant` 입력(동작 미확인, `research.md` §5).
- **권고**: 액션마다 `{ level: 'all' | 'member' | 'manager' | 'groups', groupIds?: number[] }` 형태로 저장하고, 기존
  배열 값은 `{ level: 'groups', groupIds }` 로, 기존 `'all'` 기본값은 `{ level: 'all' }` 로 읽는다(쓰기 시 새 형태로
  바꿈, 읽기 호환 유지). 액션에 `access`·`manager` 를 더한다. 게시판 관리자 회원 목록은 인스턴스 단위로 저장하며
  (`ModuleConfig.config` 또는 별도 테이블, run-phase 결정), 판정 함수는 관리자로 지정된 회원에게 모든 액션을 허용한다.
- 접근 권한 실패: 게시판·페이지 화면 전체를 거부한다(목록·보기·쓰기 이전에 판정).
- 되돌리기: 읽기 호환을 유지하므로 기존 데이터 이전이 필요 없다.

## D13 — 신고 로그와 신고 취소 (REQ-CONT-012) — 권고 (plan 단계 확인 완료)

- 현재: `DocumentReport` 한 저장소(`documentId`·`commentId`·`reporterId`·`reason`·`resolved`·`regdate`,
  `schema.prisma:1038`). 신고 생성의 중복 판정은 `resolved` 를 보지 않고 같은 대상·신고자의 행을 찾는다
  (`packages/document/src/report.ts:60-66`, `research.md` §2.13).
- **권고**: 신고 수는 대상별 `resolved = false` 행 수다. 신고 로그 화면은 대상의 모든 행을 보인다. 신고 취소:
  "재신고 방지"가 꺼져 있으면 대상의 행을 지운다 → 위 중복 판정에 걸리지 않아 같은 회원이 다시 신고할 수 있다.
  켜져 있으면 행을 남기고 `resolved = true` 로 바꾼다 → 신고 화면에서는 사라지지만 위 중복 판정이 `resolved` 행도
  찾으므로 같은 회원의 재신고가 막힌다. 판정 코드를 바꿀 필요가 없다.
- 자동 숨김 임계치: 문서 임계치 계산은 `resolved = false` 만 세지만, 댓글 임계치 계산은 `resolved` 를 거르지 않는다
  (`report.ts:127-131`). 재신고 방지로 취소한 댓글 신고가 이후 임계치에 계속 들어가지 않도록, 신고 취소를 구현할 때
  댓글 쪽도 `resolved = false` 만 세게 맞춘다.

## D14 — 태그 구분자 (REQ-CONT-022) — 결정됨(사용자: 기본값)

- 현재: 저장소 `tagSettings.delimiters`(기본 `['comma']`), 소비처 없음(`research.md` §2.3).
- **결정**(2026-11-29 사용자): 기본값은 지금 동작과 같은 쉼표만이다(레거시 기본 쉼표·해시와 다른 의도적 차이,
  spec.md §4). 관리자는 해시·공백을 더할 수 있다.
- **권고**: 화면은 이 키를 쓴다(새 키를 만들지 않는다). 태그 입력과 문서 저장 경로가 같은 분리 함수를 쓴다. 해시 구분은
  `#` 앞에서 자르고 `#` 를 태그 이름에서 뺀다. 공백 구분은 연속 공백을 하나로 본다. Enter 로 태그를 확정하는 입력 동작은
  구분자 설정과 무관하게 유지한다.

## D15 — 게시판 기능 설정: 저장 위치·미저장 기본값·적용 지점 (REQ-CONT-001·002) — 결정됨(사용자: 포함) + 권고

- 현재(`research.md` §2.16): `Board` 의 `consultation`·`useAnonymous`·`useStatus`·`documentLengthLimit`·`commentLengthLimit`·
  `protect{Delete,Update}{Content,Comment}` 열은 설치 시드(`packages/board/src/on-install.ts:26-32`) 말고 읽는 코드가 없다.
  `updateLog`·`trashUse` 만 쓰인다(`packages/document/src/document.ts:440-444`, `trash.ts:94-95`). 특수 문자 정리·인라인 데이터
  URL 상한·목록 항목 선택·댓글 자리 남김·mid 변경은 저장소부터 없다.
- **결정(2026-11-29 사용자)**: `board_name`·`list`·`anonymous_name`·`anonymous_except_admin`·`filter_specialchars`·
  `inline_data_url_limit`·`comment_delete_message`·`update_order_on_comment`·`protect_*_limit`·`protect_admin_content_*`·
  `protect_document_regdate*`·`protect_comment_regdate*` 를 저장·화면·동작까지 포함한다. 이 필드가 기대는 기존 필드(익명 모드,
  보호 규칙)와 같은 화면의 나머지 기존 필드(상담·허용 상태·길이 제한)도 동작에 잇는다(작성 결정, spec.md §4).
- **권고 — 저장과 기본값**

  | 레거시 필드 | rhymix-ts 저장 | 미저장·열 기본값 | 레거시 기본(`board.model.php:50-75`) | 지금 동작 | 롤아웃 때 바뀌는가 |
  |---|---|---|---|---|---|
  | `board_name` | `ModuleInstance.mid`(기존 열) | — | — | 바꿀 경로 없음 | 아니오 |
  | `list` | 새 열(순서 있는 항목 목록, null 허용) | null = 지금 6열(번호·제목·작성자·작성일·조회수·추천수) | `no,title,nick_name,regdate,readed_count`(`board.model.php:116`) | 6열 고정(`index-page.tsx:163-168`) | 아니오 |
  | `consultation` | `Board.consultation`(기존) | false | `N` | 읽지 않음 | 아니오 |
  | `use_anonymous` | `Board.useAnonymous`(기존) | false | `N` | 읽지 않음 | 아니오 |
  | `anonymous_name` | 새 열 | `anonymous` | `anonymous` | 없음 | 아니오(익명 꺼짐) |
  | `anonymous_except_admin` | 새 열 | false | `N` | 없음 | 아니오 |
  | `filter_specialchars` | 새 열 | true | `Y` | 정리 없음 | **예** — 새로 쓰거나 고치는 글·댓글의 제목·내용·태그에서 RLO·한글 채움 문자를 지우고 결합 문자 4개 이상을 3개로 줄인다. 거부는 없다 |
  | `inline_data_url_limit` | 새 열(KB, null 허용) | null = 제한 없음 | 64KB | 없음 | 아니오 |
  | `document_length_limit`·`comment_length_limit` | 기존 열(바이트) | 1048576·131072 | 1024KB·128KB | 읽지 않음(입력 검증은 `min(1)` 뿐) | 이론상 예 — 1MB·128KB 를 넘는 게시판 관리자 아닌 사람의 글·댓글을 거부. 개발 DB 글 최대 60바이트, 댓글 0건(`research.md` §4) |
  | `use_status[]` | `Board.useStatus`(기존) | PUBLIC·SECRET·TEMP | `PUBLIC` | 읽지 않음(라우터는 3종 모두 받음) | 아니오(열 기본값이 3종 전부) |
  | `comment_delete_message` | 새 열(`no`·`yes`·`only_comment`) | `no` | `no` | 삭제한 댓글은 목록에서 사라짐 | 아니오 |
  | `update_order_on_comment` | 새 열 | false | `N` | 댓글 작성의 `commentCount` 증가가 `@updatedAt` 으로 글의 `lastUpdate` 만 바꾼다고 읽힘(`updateOrder` 는 그대로) | **예** — 댓글이 글의 `lastUpdate` 를 더 바꾸지 않는다. 켜면 `lastUpdate`·`updateOrder` 를 함께 바꿔 "업데이트순" 정렬(`document.ts:683` `update_order`)에 반영된다 |
  | `protect_*_content`·`protect_*_comment` + `*_limit` | 기존 Int 열(0 = 꺼짐, N ≥ 1 = 임계 개수) | 0 | 꺼짐, limit 1 | 읽지 않음 | 아니오 |
  | `protect_document_regdate`·`protect_comment_regdate` | 새 열(일수, 0 = 꺼짐) | 0 | 빈 값(꺼짐) | 없음 | 아니오 |
  | `protect_admin_content_update`·`_delete` | 새 열 2개 | true | `Y` | 없음 | 아니오 — 이 보호가 막는 사람은 최고 관리자 글을 고칠 권한을 가진 게시판 관리자뿐이고, 게시판 관리자는 REQ-CONT-004 가 새로 만든다 |

  레거시는 보호 개수에 체크와 `*_limit` 를 따로 두고 체크 + 0 = 항상 보호도 가능하다. rhymix-ts 는 기존 Int 열 하나로 두고
  0 = 꺼짐으로 읽는다. 화면 입력은 체크 + 개수(최소 1)로 보이고 저장은 열 하나다. 롤아웃 전 다른 DB 에 적용하기 전에
  `select max(octet_length(content)) from documents`·`... from comments` 와 `select count(*) filter (where "useAnonymous" or consultation), count(*) from boards` 를 실행해 progress.md 에 남긴다.
- **권고 — 적용 지점**
  1. 쓰기·수정·삭제 규칙(특수 문자 정리, 인라인 데이터 URL·길이·상태 제한, 수정·삭제 보호, 익명 이름, 자리 남김, 글
     갱신)은 방문자 쓰기 경로가 모두 지나는 도메인 함수 한 곳(`packages/document`·`packages/comment` 의 생성·수정·삭제)에
     둔다. 화면·tRPC·Server Action 이 같은 함수를 부르는지 호출자를 전부 센 뒤 시작한다. 관리자 화면의 일괄 처리
     (REQ-CONT-013)는 관리자 작업이라 이 방문자 규칙을 적용하지 않는다(레거시 관리자 일괄 처리도 게시판 컨트롤러를 거치지
     않는다).
  2. 게시판 관리자 판정은 REQ-CONT-004(D12)의 판정 함수를 쓴다. 사이트 관리자는 게시판 관리자로 본다. 최고 관리자 글
     보호의 "최고 관리자"는 사이트 관리자 역할이다.
  3. 익명: 레거시처럼 쓰는 시점에 이름을 만들어 글·댓글 행의 표시 이름에 기록한다. 작성자 id 는 권한 판정(본인 글
     수정)에 필요하므로 저장하되, 방문자 화면과 방문자용 API 응답에는 작성자 닉네임·아이디·회원 링크를 내지 않는다.
     이름 패턴 변수와 자릿수는 레거시 `createAnonymousName`(`board.controller.php:910-937`)과 같다.
  4. 상담 모드: 목록·보기·쓰기 판정 앞에서 거른다. 공지는 레거시처럼 모두에게 보인다(`board.view.php:323`).
  5. 댓글 자리 남김: 내용을 "삭제된 댓글"로 바꾸고 작성자 정보를 지운 행을 남긴다(삭제 표시는 유지, 대댓글 연결 유지).
     `only_comment` 는 대댓글이 있을 때만, `yes` 는 모든 삭제에 적용한다. 휴지통 사용이면 원래 내용은 휴지통 쪽에 남는다
     (레거시 `board.controller.php:686-700`).
  6. mid 변경: 새 mid 를 생성 프로시저와 같은 형식 규칙(`routers/admin/module.ts:33`)과 사이트 안 중복으로 검사한 뒤, 한
     트랜잭션에서 `ModuleInstance.mid` 와 옛 mid 를 주소로 가진 메뉴 항목(`MenuItem.url` 이 `/<옛 mid>` 또는 `<옛 mid>`)을
     바꾼다. 감사 기록은 게시판 설정 저장의 1행(`board:<id>`) 하나다.
  7. 목록 항목 후보는 레거시 후보 16개(`board.model.php:152-154` — 번호·제목·작성일·마지막 수정·마지막 댓글·게시판 이름·
     닉네임·아이디·이름·조회 수·추천 수·비추천 수·댓글 수·썸네일·요약·댓글 허용 상태)와 그 게시판의 확장 변수다. 각 항목의
     값 출처(예: 썸네일 = 첫 이미지 첨부의 변형본, 요약 = `contentText` 앞부분)는 run-phase 가 정한다. rhymix-ts 에 값이
     없는 항목이 나오면 blocker 로 보고한다.
- 대안: 새 설정을 `ModuleConfig.config` JSON 에 두기. 열 추가보다 마이그레이션이 가볍지만 목록 조회가 이미 `Board` 열을
  읽고 있어(D1) 이중 경로가 생긴다.
- 되돌리기: 새 열은 가산적이다. 지금 동작이 바뀌는 두 가지(특수 문자 정리, 댓글 시 글 갱신)는 설정 값을 바꾸면 되돌릴 수
  있다. 이미 정리되어 저장된 글 내용은 되돌리지 않는다.
