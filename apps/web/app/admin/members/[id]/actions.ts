'use server';
/**
 * 회원 상세 화면 저장 Server Action — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-002~007).
 *
 * FormData 를 admin.user.updateProfile 입력으로 바꿔 호출하고 결과를 폼 상태로 돌려준다.
 * 검증·권한·원자적 저장·감사 기록은 모두 프로시저가 맡는다(design.md D6) — 여기서 DB 를 직접 쓰지 않는다.
 * 새 비밀번호는 이 함수의 반환값·오류 메시지 어디에도 싣지 않는다.
 */
import { revalidatePath } from 'next/cache';
import { TRPCError } from '@trpc/server';
import { getServerCaller } from '@/lib/trpc/server';

export interface MemberEditState {
  saved?: boolean;
  /** 폼 전체에 대한 오류 */
  error?: string;
  /** 필드 이름 → 오류 메시지 (loginId·emailAddress·nickName·status·isAdmin·groupIds·extraVars·form) */
  errors?: Record<string, string>;
}

/** 빈 문자열은 null 로 — 비워서 저장하면 값을 지운다는 뜻이다. */
function nullable(formData: FormData, key: string): string | null {
  const v = String(formData.get(key) ?? '').trim();
  return v === '' ? null : v;
}

export async function updateMemberAction(
  _prev: MemberEditState,
  formData: FormData,
): Promise<MemberEditState> {
  const userId = Number(formData.get('userId'));
  if (!Number.isInteger(userId) || userId <= 0) {
    return { error: '대상 회원이 올바르지 않습니다.' };
  }

  // 가입 추가 항목: `extra:<key>` 는 문자열, `extraBool:<key>` 는 체크박스(숨은 false + 체크 시 true — 마지막 값이 이긴다).
  const extraVars: Record<string, string | boolean> = {};
  for (const [name, value] of formData.entries()) {
    if (typeof value !== 'string') continue;
    if (name.startsWith('extra:')) extraVars[name.slice('extra:'.length)] = value;
    else if (name.startsWith('extraBool:')) extraVars[name.slice('extraBool:'.length)] = value === 'true';
  }

  const newPassword = String(formData.get('newPassword') ?? '');

  try {
    const caller = await getServerCaller();
    const result = await caller.admin.user.updateProfile({
      userId,
      loginId: String(formData.get('loginId') ?? ''),
      emailAddress: String(formData.get('emailAddress') ?? ''),
      userName: nullable(formData, 'userName'),
      nickName: String(formData.get('nickName') ?? ''),
      status: String(formData.get('status') ?? '') as 'APPROVED' | 'SUSPENDED' | 'DENIED' | 'UNAUTHED',
      isAdmin: formData.get('isAdmin') === 'on',
      groupIds: formData.getAll('groupIds').map((v) => Number(v)),
      allowMessages: formData.get('allowMessages') === 'on',
      extraVars,
      newPassword: newPassword === '' ? undefined : newPassword,
      restrictedUntil: nullable(formData, 'restrictedUntil'),
      restrictionReason: nullable(formData, 'restrictionReason'),
      denyReason: nullable(formData, 'denyReason'),
      adminMemo: nullable(formData, 'adminMemo'),
    });

    if (!result.ok) {
      return { errors: result.errors };
    }
  } catch (err) {
    if (err instanceof TRPCError) {
      // zod 입력 검증 실패의 message 는 JSON 배열이라 그대로 보여 주지 않는다.
      const friendly = err.message.trimStart().startsWith('[') ? '입력값을 확인해주세요.' : err.message;
      return { error: friendly };
    }
    return { error: '회원 정보를 저장하는 중 오류가 발생했습니다.' };
  }

  revalidatePath(`/admin/members/${userId}`);
  return { saved: true };
}
