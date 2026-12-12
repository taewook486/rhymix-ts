# LEGACY-PARITY-002 M3 후속 수리 F1~F3 (moai2, 2026-12-12)

기준 HEAD: `53c1a3f` (작업 후에도 동일, git 쓰기 없음)

## 수리 내용
- **F1** `authLog.purge`, `user.nicknameLog.purge` 의 `days` 에 `.max(36500)`.
  액션의 입력 스키마에도 같은 상한을 넣었다(라우터 입력 오류는 zod 이슈 JSON 문자열이라 화면에 그대로 보이기 때문).
- **F2** 회원 검색 `findMany` 에 `orderBy: { id: 'asc' }`. 결과가 500명이면 응답 `truncated: true`,
  화면에 "일치 회원이 많아 일부만 검색했습니다. 검색어를 더 좁혀 주세요."
  (정확히 500명만 일치해도 안내가 나온다.)
- **F3** `revalidatePath` 를 삭제 `try` 밖으로 옮기고, 실패해도 로그만 남기고 삭제 성공을 돌려준다.
  `try` 밖에 두기만 하면 예외가 액션 밖으로 나가 다시 실패로 보이므로 별도 `try/catch` 로 감쌌다.

## 변경 파일 (8)
- `apps/web/server/api/routers/admin/auth-log.ts`, `auth-log.test.ts`
- `apps/web/server/api/routers/admin/user.ts` (`nicknameLog.purge` 입력 한 줄), `user.nickname-purge.test.ts`
- `apps/web/app/admin/members/auth-log/actions.ts`, `actions.test.ts`, `page.tsx`, `page.test.tsx`

`nickname-log/` 화면은 액션이 `auth-log/actions.ts` 에 있어 수정이 필요 없었다.

## 명령과 실제 출력
RED (구현 전, `.moai/state/verify/lgp-002-m3-fix/vitest-red.txt`)
```
 Test Files  4 failed | 3 passed (7)
      Tests  9 failed | 94 passed (103)
exit=1
```
GREEN (`vitest.txt`, 루트에서 실행)
```
npx vitest run apps/web/app/admin/members/auth-log apps/web/app/admin/members/nickname-log \
  apps/web/server/api/routers/admin/auth-log.test.ts apps/web/server/api/routers/admin/user
 Test Files  7 passed (7)
      Tests  103 passed (103)
exit=0
```
`pnpm -r typecheck` (`typecheck.txt`): `error TS` 0건, `exit=0`

## 브라우저 확인 (F2 안내만, 삭제 버튼은 누르지 않음)
`.moai/state/verify/lgp-002-m3-fix/` (`f2-browser.mjs`, `f2-browser.txt`, `f2-notice.png`)
```
500명 일치: notice=1 총 0건
111명 일치: notice=0 총 0건
검색 없음: notice=0 총 25건
```
- 개발 DB 에 시드 회원 500명(`lgp002f2u*`, `@seed.invalid`)을 넣고 확인 뒤 500건을 삭제했다. 현재 `users` 2건.
- 확인 중 admin 로그인 1건이 `login_attempts` 에 남았다.
- 내가 띄운 dev 서버는 내렸다(3000 비어 있음).

## 미검증
- eslint 는 이번 변경에 대해 돌리지 않았다.
- F1 상한과 F3 는 단위 테스트로만 확인했다(브라우저 확인 범위 밖).
- 전체 테스트 스위트는 실행하지 않았다.
