/**
 * 인증 로그 화면 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-008·009).
 *
 * Server Component. `admin.authLog.list` 로 로그인 시도 기록을 최신순으로 보여 주고,
 * 결과 유형 필터와 IP·식별자·회원(아이디·이메일·이름·닉네임) 검색, 페이지 이동, 기간 삭제를 제공한다.
 * 식별자 원문은 관리자에게만 보인다(design.md D4).
 *
 * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-008, REQ-MEMB-009
 */
import Link from 'next/link';
import { getServerCaller } from '@/lib/trpc/server';
import { PurgeForm } from './PurgeForm';
import { purgeAuthLogAction } from './actions';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 50;

const RESULT_LABELS = {
  SUCCESS: '성공',
  INVALID_CREDENTIALS: '실패 (INVALID_CREDENTIALS)',
  STATUS_BLOCKED: '차단 (STATUS_BLOCKED)',
  RATE_LIMITED: '횟수 제한 (RATE_LIMITED)',
} as const;
type ResultKey = keyof typeof RESULT_LABELS;

const FIELD_LABELS = {
  all: '전체',
  ip: 'IP 주소',
  identifier: '입력한 식별자',
  userId: '회원 아이디',
  email: '이메일',
  userName: '이름',
  nickName: '닉네임',
} as const;
type FieldKey = keyof typeof FIELD_LABELS;

const RESULT_BADGE: Record<ResultKey, string> = {
  SUCCESS: 'bg-green-100 text-green-800',
  INVALID_CREDENTIALS: 'bg-red-100 text-red-800',
  STATUS_BLOCKED: 'bg-amber-100 text-amber-800',
  RATE_LIMITED: 'bg-orange-100 text-orange-800',
};

interface PageProps {
  searchParams: Promise<{ page?: string; search?: string; field?: string; result?: string }>;
}

function isResultKey(v: string | undefined): v is ResultKey {
  return !!v && v in RESULT_LABELS;
}
function isFieldKey(v: string | undefined): v is FieldKey {
  return !!v && v in FIELD_LABELS;
}

export default async function AdminAuthLogPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const parsedPage = Number(sp.page);
  const page = Number.isInteger(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const search = sp.search?.trim() || undefined;
  const field: FieldKey = isFieldKey(sp.field) ? sp.field : 'all';
  const result = isResultKey(sp.result) ? sp.result : undefined;

  const caller = await getServerCaller();
  const data = await caller.admin.authLog.list({
    page,
    pageSize: PAGE_SIZE,
    searchField: field,
    ...(search ? { search } : {}),
    ...(result ? { result } : {}),
  });

  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));

  const pageHref = (p: number) => {
    const q = new URLSearchParams();
    if (search) q.set('search', search);
    if (field !== 'all') q.set('field', field);
    if (result) q.set('result', result);
    q.set('page', String(p));
    return `?${q.toString()}`;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">인증 로그</h1>
        <Link href="/admin/members/nickname-log" className="text-sm text-blue-600 hover:underline">
          닉네임 변경 기록 →
        </Link>
      </div>

      <form method="get" className="flex flex-wrap items-center gap-2 mb-4 text-sm">
        <select
          name="result"
          defaultValue={result ?? ''}
          aria-label="결과 유형"
          className="border border-zinc-300 rounded px-3 py-1.5"
        >
          <option value="">결과 전체</option>
          {(Object.keys(RESULT_LABELS) as ResultKey[]).map((k) => (
            <option key={k} value={k}>
              {RESULT_LABELS[k]}
            </option>
          ))}
        </select>
        <select
          name="field"
          defaultValue={field}
          aria-label="검색 대상"
          className="border border-zinc-300 rounded px-3 py-1.5"
        >
          {(Object.keys(FIELD_LABELS) as FieldKey[]).map((k) => (
            <option key={k} value={k}>
              {FIELD_LABELS[k]}
            </option>
          ))}
        </select>
        <input
          type="text"
          name="search"
          defaultValue={search ?? ''}
          placeholder="검색어"
          aria-label="검색어"
          className="border border-zinc-300 rounded px-3 py-1.5 w-64"
        />
        <button type="submit" className="px-3 py-1.5 bg-zinc-800 text-white rounded hover:bg-zinc-700">
          검색
        </button>
        {(search || result || field !== 'all') && (
          <Link href="/admin/members/auth-log" className="text-zinc-500 hover:underline">
            초기화
          </Link>
        )}
      </form>

      <PurgeForm action={purgeAuthLogAction} minDays={data.minPurgeDays} label="인증 로그" />

      {data.truncated && (
        <p className="mb-2 rounded bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
          일치 회원이 많아 일부만 검색했습니다. 검색어를 더 좁혀 주세요.
        </p>
      )}

      <div className="text-sm text-zinc-500 mb-2">총 {data.total}건</div>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="bg-zinc-100">
            <th className="text-left px-3 py-2 font-medium">시각</th>
            <th className="text-left px-3 py-2 font-medium">IP</th>
            <th className="text-left px-3 py-2 font-medium">입력한 식별자</th>
            <th className="text-left px-3 py-2 font-medium">결과</th>
            <th className="text-left px-3 py-2 font-medium">일치 회원</th>
          </tr>
        </thead>
        <tbody>
          {data.items.map((item) => (
            <tr key={item.id} className="border-t border-zinc-200 hover:bg-zinc-50">
              <td className="px-3 py-2 text-zinc-500">{new Date(item.createdAt).toLocaleString('ko-KR')}</td>
              <td className="px-3 py-2 font-mono text-xs">{item.ip}</td>
              <td className="px-3 py-2 font-mono text-xs">{item.identifier ?? '—'}</td>
              <td className="px-3 py-2">
                <span
                  className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${RESULT_BADGE[item.result]}`}
                >
                  {RESULT_LABELS[item.result]}
                </span>
              </td>
              <td className="px-3 py-2">
                {item.member ? (
                  <Link href={`/admin/members/${item.member.id}`} className="text-blue-600 hover:underline">
                    {item.member.loginId} ({item.member.nickName})
                  </Link>
                ) : (
                  <span className="text-zinc-400">일치 회원 없음</span>
                )}
              </td>
            </tr>
          ))}
          {data.items.length === 0 && (
            <tr>
              <td colSpan={5} className="px-3 py-8 text-center text-zinc-400">
                기록이 없습니다.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {totalPages > 1 && (
        <div className="flex flex-wrap gap-2 mt-4 text-sm">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <a
              key={p}
              href={pageHref(p)}
              className={`px-3 py-1 rounded border ${
                p === data.page
                  ? 'bg-zinc-800 text-white border-zinc-800'
                  : 'border-zinc-300 text-zinc-600 hover:bg-zinc-50'
              }`}
            >
              {p}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
