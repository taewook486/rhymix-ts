'use client';
/**
 * 회원 상세·수정 폼 (Client Component) — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-002~007).
 *
 * 한 폼에서 한 번에 저장한다(레거시 방식). 검증에 실패하면 서버가 전체를 거부하고 필드별 오류를 돌려준다.
 * 이용 제한·거부 사유·관리자 메모는 관리자 전용 값이며 회원 화면에는 나가지 않는다(REQ-MEMB-007).
 */
import { startTransition, useActionState, useEffect, useRef } from 'react';
import { updateMemberAction, type MemberEditState } from './actions';

export interface MemberEditFormProps {
  profile: {
    id: number;
    loginId: string;
    emailAddress: string;
    userName: string | null;
    nickName: string;
    status: string;
    isAdmin: boolean;
    allowMessages: boolean;
    extraVars: Record<string, unknown>;
    restrictedUntil: string | null;
    restrictionReason: string | null;
    denyReason: string | null;
    adminMemo: string | null;
    groupIds: number[];
    nicknameChangeAllowed: boolean;
  };
  groups: Array<{ id: number; title: string; isDefault: boolean }>;
  customFields: Array<{ key: string; label: string; type: string; required: boolean }>;
}

const STATUS_OPTIONS: Array<[string, string]> = [
  ['APPROVED', '승인'],
  ['UNAUTHED', '미인증'],
  ['SUSPENDED', '정지'],
  ['DENIED', '거부'],
];

const INPUT = 'w-full border border-zinc-300 rounded px-3 py-2';

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="text-xs text-red-600 mt-1" role="alert">
      {message}
    </p>
  );
}

export function MemberEditForm({ profile, groups, customFields }: MemberEditFormProps) {
  const [state, formAction, isPending] = useActionState<MemberEditState, FormData>(updateMemberAction, {});
  const passwordRef = useRef<HTMLInputElement>(null);
  const errors = state.errors ?? {};

  // 저장에 성공하면 새 비밀번호 칸을 비운다(화면에 평문을 남기지 않는다).
  useEffect(() => {
    if (state.saved && passwordRef.current) passwordRef.current.value = '';
  }, [state]);

  return (
    // `action={...}` 대신 onSubmit 에서 직접 호출한다: React 19 는 폼 액션이 끝나면 비제어 입력을 초기값으로
    // 되돌려, 서버가 저장을 거부해도 관리자가 방금 입력한 값이 사라지고 오류만 엉뚱한 값 옆에 남는다.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="max-w-2xl space-y-8"
    >
      <input type="hidden" name="userId" value={profile.id} />

      {state.saved && (
        <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2" role="status">
          저장되었습니다.
        </p>
      )}
      {state.error && (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}
      <FieldError message={errors.form} />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">계정 정보</h2>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="loginId">아이디</label>
          <input id="loginId" name="loginId" required maxLength={80} defaultValue={profile.loginId} className={INPUT} />
          <FieldError message={errors.loginId} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="emailAddress">이메일</label>
          <input id="emailAddress" name="emailAddress" type="email" required defaultValue={profile.emailAddress} className={INPUT} />
          <FieldError message={errors.emailAddress} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="userName">이름</label>
          <input id="userName" name="userName" maxLength={80} defaultValue={profile.userName ?? ''} className={INPUT} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="nickName">닉네임</label>
          <input
            id="nickName"
            name="nickName"
            required
            maxLength={40}
            defaultValue={profile.nickName}
            readOnly={!profile.nicknameChangeAllowed}
            className={`${INPUT} ${profile.nicknameChangeAllowed ? '' : 'bg-zinc-100 text-zinc-500'}`}
          />
          {!profile.nicknameChangeAllowed && (
            <p className="text-xs text-zinc-500 mt-1">현재 닉네임 변경이 허용되지 않아 수정할 수 없습니다.</p>
          )}
          <FieldError message={errors.nickName} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allowMessages" defaultChecked={profile.allowMessages} className="h-4 w-4" />
          쪽지 수신 허용
        </label>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">상태·권한</h2>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="status">상태</label>
          <select id="status" name="status" defaultValue={profile.status} className={INPUT}>
            {STATUS_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <p className="text-xs text-zinc-500 mt-1">정지·거부로 바꾸면 이 회원의 기존 세션이 모두 끊어집니다.</p>
          <FieldError message={errors.status} />
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isAdmin" defaultChecked={profile.isAdmin} className="h-4 w-4" />
            관리자
          </label>
          <FieldError message={errors.isAdmin} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">그룹</h2>
        {groups.map((g) => (
          <label key={g.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="groupIds"
              value={g.id}
              defaultChecked={profile.groupIds.includes(g.id)}
              className="h-4 w-4"
            />
            {g.title}
            {g.isDefault ? ' [기본]' : ''}
          </label>
        ))}
        <FieldError message={errors.groupIds} />
      </section>

      {customFields.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">가입 추가 항목</h2>
          {customFields.map((f) => {
            const value = profile.extraVars[f.key];
            if (f.type === 'checkbox') {
              return (
                <label key={f.key} className="flex items-center gap-2 text-sm">
                  <input type="hidden" name={`extraBool:${f.key}`} value="false" />
                  <input type="checkbox" name={`extraBool:${f.key}`} value="true" defaultChecked={value === true} className="h-4 w-4" />
                  {f.label}
                </label>
              );
            }
            const str = typeof value === 'string' ? value : '';
            return (
              <div key={f.key}>
                <label className="block text-sm font-medium mb-1" htmlFor={`extra-${f.key}`}>{f.label}</label>
                {f.type === 'textarea' ? (
                  <textarea id={`extra-${f.key}`} name={`extra:${f.key}`} defaultValue={str} rows={3} className={INPUT} />
                ) : (
                  <input id={`extra-${f.key}`} name={`extra:${f.key}`} defaultValue={str} className={INPUT} />
                )}
              </div>
            );
          })}
          <FieldError message={errors.extraVars} />
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">이용 제한 (관리자 전용)</h2>
        <p className="text-xs text-zinc-500">
          종료일까지(당일 포함) 이 회원의 로그인이 거부됩니다. 회원에게는 제한 사실도 사유도 알려 주지 않으며,
          아래 네 값은 관리자 화면에만 보입니다. 종료일을 비우면 제한이 풀립니다.
        </p>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="restrictedUntil">제한 종료일</label>
          <input id="restrictedUntil" name="restrictedUntil" type="date" defaultValue={profile.restrictedUntil ?? ''} className={INPUT} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="restrictionReason">제한 사유</label>
          <input id="restrictionReason" name="restrictionReason" maxLength={500} defaultValue={profile.restrictionReason ?? ''} className={INPUT} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="denyReason">거부 사유</label>
          <input id="denyReason" name="denyReason" maxLength={500} defaultValue={profile.denyReason ?? ''} className={INPUT} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="adminMemo">관리자 메모</label>
          <textarea id="adminMemo" name="adminMemo" maxLength={2000} rows={3} defaultValue={profile.adminMemo ?? ''} className={INPUT} />
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">비밀번호 재설정</h2>
        <input
          ref={passwordRef}
          type="password"
          name="newPassword"
          minLength={8}
          maxLength={100}
          autoComplete="new-password"
          placeholder="바꾸지 않으려면 비워 두세요 (최소 8자)"
          className={INPUT}
        />
        <p className="text-xs text-zinc-500">저장하면 해시로만 보관되고 이 회원의 기존 세션이 모두 끊어집니다.</p>
      </section>

      <button
        type="submit"
        disabled={isPending}
        className="px-4 py-2 bg-zinc-900 text-white rounded hover:bg-zinc-700 disabled:opacity-50"
      >
        {isPending ? '저장 중…' : '저장'}
      </button>
    </form>
  );
}
