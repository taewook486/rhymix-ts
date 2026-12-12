'use client';
/**
 * 기록 기간 삭제 폼 (Client Component) — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-009).
 *
 * 인증 로그와 닉네임 변경 기록 화면이 함께 쓴다. 어떤 기록을 지울지는 `action` 이 정한다.
 * 삭제 전에 한 번 확인을 받는다(되돌릴 수 없는 작업).
 */
import { useActionState } from 'react';
import type { PurgeState } from './actions';

const initialState: PurgeState = {};

interface PurgeFormProps {
  action: (prev: PurgeState | null, formData: FormData) => Promise<PurgeState>;
  /** 허용되는 최소 일수 — 입력 안내용이다. 판정은 서버가 한다. */
  minDays: number;
  /** 지울 기록의 이름. 예: "인증 로그" */
  label: string;
}

export function PurgeForm({ action, minDays, label }: PurgeFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form
      action={formAction}
      className="flex flex-wrap items-center gap-2 mb-4 text-sm"
      onSubmit={(e) => {
        const days = (e.currentTarget.elements.namedItem('days') as HTMLInputElement | null)?.value;
        if (!window.confirm(`${label} 중 ${days}일보다 오래된 기록을 삭제합니다. 되돌릴 수 없습니다. 계속할까요?`)) {
          e.preventDefault();
        }
      }}
    >
      <input
        type="number"
        name="days"
        min={minDays}
        step={1}
        defaultValue={Math.max(30, minDays)}
        required
        aria-label={`${label} 삭제 기준 일수`}
        className="border border-zinc-300 rounded px-3 py-1.5 w-24"
      />
      <span className="text-zinc-600">일보다 오래된 {label} 삭제</span>
      <button
        type="submit"
        disabled={isPending}
        className="px-3 py-1.5 bg-red-700 text-white rounded hover:bg-red-600 disabled:opacity-50"
      >
        {isPending ? '삭제 중...' : '기록 삭제'}
      </button>
      <span className="text-zinc-400">(최소 {minDays}일)</span>
      {state.error && (
        <p className="w-full text-red-600" role="alert">
          {state.error}
        </p>
      )}
      {state.deleted !== undefined && !state.error && (
        <p className="w-full text-green-700" role="status">
          {state.deleted}건 삭제
        </p>
      )}
    </form>
  );
}
