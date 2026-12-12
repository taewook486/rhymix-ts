'use server'
/**
 * 인증 로그·닉네임 변경 기록 기간 삭제 Server Actions — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-009).
 *
 * 두 액션 모두 tRPC 프로시저(protectedAdminProcedure)로 위임하므로 관리자 가드(관리자 확인·IP 제한·
 * 사이트 잠금·2FA, REQ-MEMB-021)와 AdminLog 기록(auditLogger)이 그대로 적용된다.
 * 최소 일수 판정은 프로시저가 한다 — 화면의 min 속성은 안내일 뿐이다.
 *
 * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-009, REQ-MEMB-021
 */
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { TRPCError } from '@trpc/server'
import { getServerCaller } from '@/lib/trpc/server'

export interface PurgeState {
  error?: string
  /** 마지막 삭제 결과. 화면에 "N건 삭제" 로 보인다. */
  deleted?: number
}

const PurgeInputSchema = z.object({
  days: z.coerce.number({ message: '일수를 숫자로 입력하세요.' }).int('일수는 정수여야 합니다.'),
})

function parseDays(formData: FormData): { days: number } | { error: string } {
  const raw = formData.get('days')
  if (raw === null || String(raw).trim() === '') return { error: '삭제 기준 일수를 입력하세요.' }
  const parsed = PurgeInputSchema.safeParse({ days: raw })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? '일수가 올바르지 않습니다.' }
  return parsed.data
}

export async function purgeAuthLogAction(
  _prev: PurgeState | null,
  formData: FormData,
): Promise<PurgeState> {
  const input = parseDays(formData)
  if ('error' in input) return { error: input.error }
  try {
    const caller = await getServerCaller()
    const res = await caller.admin.authLog.purge({ days: input.days })
    revalidatePath('/admin/members/auth-log')
    return { deleted: res.deleted }
  } catch (err) {
    if (err instanceof TRPCError) return { error: err.message }
    return { error: '인증 로그 삭제 중 오류가 발생했습니다.' }
  }
}

export async function purgeNicknameLogAction(
  _prev: PurgeState | null,
  formData: FormData,
): Promise<PurgeState> {
  const input = parseDays(formData)
  if ('error' in input) return { error: input.error }
  try {
    const caller = await getServerCaller()
    const res = await caller.admin.user.nicknameLog.purge({ days: input.days })
    revalidatePath('/admin/members/nickname-log')
    return { deleted: res.deleted }
  } catch (err) {
    if (err instanceof TRPCError) return { error: err.message }
    return { error: '닉네임 변경 기록 삭제 중 오류가 발생했습니다.' }
  }
}
