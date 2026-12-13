/**
 * 회원 상세·수정 페이지 — SPEC-LEGACY-PARITY-002 M2 (REQ-MEMB-001~007).
 *
 * Server Component. 상세 보기와 수정을 한 화면에 둔다(레거시 방식). 읽기는 admin.user.getProfile
 * (비밀번호 해시를 읽지 않는 전용 조회), 저장은 MemberEditForm → updateMemberAction → admin.user.updateProfile.
 *
 * @MX:SPEC: SPEC-LEGACY-PARITY-002 REQ-MEMB-001, REQ-MEMB-002, REQ-MEMB-007
 */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPointName } from '@/lib/admin/point-name';
import { getServerCaller } from '@/lib/trpc/server';
import { MemberEditForm } from './MemberEditForm';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ id: string }>;
}

const KST = 'Asia/Seoul';
const fmt = (d: Date | string | null) =>
  d ? new Date(d).toLocaleString('ko-KR', { timeZone: KST, hour12: false }) : '—';

export default async function AdminMemberDetailPage({ params }: PageProps) {
  const { id } = await params;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) notFound();

  const caller = await getServerCaller();
  let profile;
  try {
    profile = await caller.admin.user.getProfile({ userId });
  } catch (err) {
    if ((err as { code?: string })?.code === 'NOT_FOUND') notFound();
    throw err;
  }
  const groups = await caller.admin.group.list();
  const pointName = await getPointName();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/members" className="text-zinc-600 hover:text-zinc-900">
          ← 목록으로
        </Link>
      </div>

      <h1 className="text-xl font-semibold">회원 상세 — {profile.nickName}</h1>

      <dl className="grid max-w-2xl grid-cols-2 gap-x-6 gap-y-2 rounded border border-zinc-200 p-4 text-sm">
        <dt className="text-zinc-500">가입일</dt>
        <dd>{fmt(profile.createdAt)}</dd>
        <dt className="text-zinc-500">마지막 로그인</dt>
        <dd>{fmt(profile.lastLoginAt)}</dd>
        <dt className="text-zinc-500">마지막 로그인 IP</dt>
        <dd className="font-mono text-xs">{profile.lastLoginIp ?? '—'}</dd>
        <dt className="text-zinc-500">포인트 잔액</dt>
        <dd>
          {profile.pointBalance.toLocaleString('ko-KR')} {pointName}
        </dd>
      </dl>

      <nav className="flex gap-4 text-sm">
        <Link href={`/admin/members/${profile.id}/points`} className="text-blue-700 hover:underline">
          포인트 이력
        </Link>
        <Link href="/admin/members/nickname-log" className="text-blue-700 hover:underline">
          닉네임 변경 기록
        </Link>
      </nav>

      <MemberEditForm
        profile={{
          id: profile.id,
          loginId: profile.loginId,
          emailAddress: profile.emailAddress,
          userName: profile.userName,
          nickName: profile.nickName,
          status: profile.status,
          isAdmin: profile.isAdmin,
          allowMessages: profile.allowMessages,
          extraVars: profile.extraVars,
          restrictedUntil: profile.restrictedUntil,
          restrictionReason: profile.restrictionReason,
          denyReason: profile.denyReason,
          adminMemo: profile.adminMemo,
          groupIds: profile.groupIds,
          nicknameChangeAllowed: profile.nicknameChangeAllowed,
        }}
        groups={groups.map((g) => ({ id: g.id, title: g.title, isDefault: g.isDefault }))}
        customFields={profile.customFields}
      />
    </div>
  );
}
