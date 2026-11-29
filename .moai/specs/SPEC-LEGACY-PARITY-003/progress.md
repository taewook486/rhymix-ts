# SPEC-LEGACY-PARITY-003 — progress

> Tier L · 5 artifacts (spec / plan / acceptance / design / research).
> 섹션 구조는 spec-frontmatter-schema.md § progress.md Section Map 을 따른다.

## §E.1 Plan-phase Audit-Ready Signal

- plan_complete_at: 2026-11-29
- plan_status: audit-ready
- plan-audit: 1회차 FAIL 0.79(`.moai/reports/plan-audit/SPEC-LEGACY-PARITY-003-iter1.md`) → v0.2.0 → 2회차 PASS 0.89
  (`.moai/reports/plan-audit/SPEC-LEGACY-PARITY-003-iter2.md`, §4 "결정 대기" 전부 제외일 때만 유효한 조건부 통과) →
  v0.3.0(2026-11-29)에서 사용자 결정에 따라 일부를 범위에 넣고 2회차 선택 정리(N1~N8, N11)를 반영. 3회차(마지막) 감사 대기.
- 작성 경과: v0.1.0(2026-11-28)은 spec.md 만 쓰고 중단됐다. v0.1.1(2026-11-29)에서 나머지 산출물을 쓰고 HEAD `6b929c2` 에서
  코드 사실을 확인했다. v0.2.0·v0.3.0(2026-11-29)은 HEAD `b1ca8a0`(002 M1 반영)에서 확인했다.
- 흡수 기준 상태: `SPEC-CONTENT-PARITY-001` PASS-WITH-DEBT 7건은 2026-11-29 런타임 실측에서 7건 모두 미확인
  (`.moai/state/collab/content-parity-001-runtime.md`). AC-CONT-016a~e 로 옮겼고 프로덕션 모드 서버에서 검증한다.
- 요구사항 25건 · 수용 기준 25건(1:1) + REQ-CONT-016 하위 기준 5건(016a~e) = 실효 29건(Tier L 상한 초과 사유는
  acceptance.md § 수용 기준 수와 Tier 상한). v0.3.0 에서 두 수 모두 그대로다(기존 요구·기준을 넓힘).
- 결정 완료(`.moai/reports/legacy-parity-verdicts/README.md`):
  - 사용자 결정(2026-11-29 1차): 공지 제외 레거시 의미·기존 행 이전(D4), 캡차 `security.captcha.*` 단일화·Turnstile 만(D7),
    업로드 설정 미설정 = 지금 동작·EXIF 제거 기본 켜짐(D8), 태그 구분자 기본 쉼표만(D14), 일괄 관리 작업 감사 1행
    (REQ-CONT-025), 영역 재배정(000 v0.3.0 개정 완료, 003 = 45 act), 모바일 스킨 2화면·`mobile_*`·`micons` 는 결정 C 범위.
  - 사용자 결정(2026-11-29 2차): 게시판 설정 12묶음 포함(REQ-CONT-001·002, D15), 외부 미디어 도구 필드·`download_short_url`
    제외, 캡차 대상 비밀번호 찾기·글·댓글 포함·기본 꺼짐(REQ-CONT-020), `RT-A1`~`RT-A6` 는 run 착수 때 삭제(plan.md M1).
  - moai 기본값 결정(1차): 모듈 분류 삭제 시 미분류(D3), 휴지통 일괄 부분 성공(D9), 모듈 복사 원자 처리(D11).
  - moai 기본값 결정(2차, 사용자가 맡김): 삭제 확인 글 수 포함(REQ-CONT-003), 문서 `icons` 포함(REQ-CONT-010, 표시 전용
    설정임을 레거시 소스로 확인), `admin_scopes[]`·`will_publish`·`search_division` 제외(spec.md §4, research.md §2.17).
- 작성 결정(Kickoff 에서 사용자가 뒤집을 수 있음, spec.md §4): 화면에 이미 있던 게시판 기능 필드(상담·익명·허용 상태·길이
  제한·보호 개수)를 동작에 잇는다(research.md §2.16 — 지금 읽는 코드 없음). 새 필드의 미저장 기본값은 레거시 기본값이고,
  인라인 데이터 URL 상한만 미저장 = 제한 없음. 지금 동작과 달라지는 것은 특수 문자 정리(기본 켜짐)와 댓글 시 글 갱신
  (기본 꺼짐) 두 가지.
- 열린 결정: 없음. 실행 순서 — 002 M1 은 main 에 들어갔다(`b1ca8a0`). M5·M6·M10 의 002 공유 파일 순서는 plan.md A.2.

## §E.2 Run-phase Evidence

_<pending run-phase>_

## §E.3 Run-phase Audit-Ready Signal

_<pending run-phase>_

## §E.4 Sync-phase Audit-Ready Signal

_<pending sync-phase>_
