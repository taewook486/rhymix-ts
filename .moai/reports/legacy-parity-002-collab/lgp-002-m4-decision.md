# LEGACY-PARITY-002 M4 사용자 결정 (2026-12-12, moai 기록)

## 포인트 기록 중복 금지 규칙
- 결정: `Point` 의 `@@unique([sourceType, sourceId])` → `@@unique([sourceType, sourceId, memberId])`
- 회수는 별도 행위 종류(`PointSourceType` 에 `*_REVOKE` 값 추가)로 **새 행**을 남긴다. 지급 행은 지우지 않는다.
- 마이그레이션 1개(M1 이후 새 디렉터리). 기존 행은 새 규칙을 위반할 수 없다(기존 규칙이 더 좁음).
- 근거: 같은 글 조회(회원별 1행), 추천(추천자·글쓴이 2행), 삭제 회수를 모두 기록하면서 DB 수준 중복 방지 유지.
- 출처: 사용자 AskUserQuestion 응답 "회원 포함 + 회수 종류".
- 후속: design.md 에 이 결정 반영은 sync 단계에서 manager-spec 이 처리.
