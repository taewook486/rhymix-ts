/**
 * 기간 삭제 Server Actions 테스트 — SPEC-LEGACY-PARITY-002 M3 (REQ-MEMB-009, REQ-MEMB-021).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TRPCError } from '@trpc/server';

const mockAuthPurge = vi.fn();
const mockNicknamePurge = vi.fn();
const mockRevalidate = vi.fn();

vi.mock('@/lib/trpc/server', () => ({
  getServerCaller: vi.fn().mockResolvedValue({
    admin: {
      authLog: { purge: (...a: unknown[]) => mockAuthPurge(...a) },
      user: { nicknameLog: { purge: (...a: unknown[]) => mockNicknamePurge(...a) } },
    },
  }),
}));

vi.mock('next/cache', () => ({ revalidatePath: (...a: unknown[]) => mockRevalidate(...a) }));

function form(days?: string): FormData {
  const fd = new FormData();
  if (days !== undefined) fd.set('days', days);
  return fd;
}

describe('purgeAuthLogAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('일수를 프로시저로 넘기고 삭제 건수를 돌려준 뒤 화면을 갱신한다', async () => {
    mockAuthPurge.mockResolvedValue({ deleted: 4, cutoff: new Date(), minDays: 1 });
    const { purgeAuthLogAction } = await import('./actions');

    const res = await purgeAuthLogAction(null, form('30'));

    expect(mockAuthPurge).toHaveBeenCalledWith({ days: 30 });
    expect(res).toEqual({ deleted: 4 });
    expect(mockRevalidate).toHaveBeenCalledWith('/admin/members/auth-log');
  });

  it('프로시저가 최소 일수 위반(BAD_REQUEST)으로 거부하면 그 메시지를 돌려준다', async () => {
    mockAuthPurge.mockRejectedValue(
      new TRPCError({ code: 'BAD_REQUEST', message: '삭제 기간은 2일 이상이어야 합니다.' }),
    );
    const { purgeAuthLogAction } = await import('./actions');

    const res = await purgeAuthLogAction(null, form('1'));

    expect(res).toEqual({ error: '삭제 기간은 2일 이상이어야 합니다.' });
    expect(mockRevalidate).not.toHaveBeenCalled();
  });

  it('관리자가 아니면(FORBIDDEN) 삭제하지 못하고 오류를 돌려준다', async () => {
    mockAuthPurge.mockRejectedValue(new TRPCError({ code: 'FORBIDDEN', message: '관리자 권한이 필요합니다.' }));
    const { purgeAuthLogAction } = await import('./actions');
    const res = await purgeAuthLogAction(null, form('30'));
    expect(res.error).toBe('관리자 권한이 필요합니다.');
    expect(res.deleted).toBeUndefined();
  });

  it.each([[undefined], [''], ['abc'], ['1.5']])('일수 입력 %j 는 프로시저를 부르지 않고 거부한다', async (v) => {
    const { purgeAuthLogAction } = await import('./actions');
    const res = await purgeAuthLogAction(null, form(v));
    expect(res.error).toBeTruthy();
    expect(mockAuthPurge).not.toHaveBeenCalled();
  });

  it('삭제는 성공했는데 화면 갱신이 실패해도 성공으로 알린다', async () => {
    mockAuthPurge.mockResolvedValue({ deleted: 4 });
    mockRevalidate.mockImplementationOnce(() => {
      throw new Error('revalidate failed');
    });
    const { purgeAuthLogAction } = await import('./actions');

    await expect(purgeAuthLogAction(null, form('30'))).resolves.toEqual({ deleted: 4 });
  });

  it('상한(36500일)을 넘는 입력은 읽을 수 있는 문구로 거부하고 프로시저를 부르지 않는다', async () => {
    const { purgeAuthLogAction } = await import('./actions');
    await expect(purgeAuthLogAction(null, form('36501'))).resolves.toEqual({
      error: '삭제 기간은 36500일 이하여야 합니다.',
    });
    expect(mockAuthPurge).not.toHaveBeenCalled();
  });

  it('예상 밖 오류는 일반 문구로 바꿔 내부 정보를 노출하지 않는다', async () => {
    mockAuthPurge.mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:5444'));
    const { purgeAuthLogAction } = await import('./actions');
    const res = await purgeAuthLogAction(null, form('30'));
    expect(res.error).toBe('인증 로그 삭제 중 오류가 발생했습니다.');
  });
});

describe('purgeNicknameLogAction', () => {
  beforeEach(() => vi.clearAllMocks());

  it('닉네임 기록 프로시저로 위임하고 닉네임 기록 화면을 갱신한다', async () => {
    mockNicknamePurge.mockResolvedValue({ deleted: 2, cutoff: new Date() });
    const { purgeNicknameLogAction } = await import('./actions');

    const res = await purgeNicknameLogAction(null, form('7'));

    expect(mockNicknamePurge).toHaveBeenCalledWith({ days: 7 });
    expect(mockAuthPurge).not.toHaveBeenCalled();
    expect(res).toEqual({ deleted: 2 });
    expect(mockRevalidate).toHaveBeenCalledWith('/admin/members/nickname-log');
  });

  it('삭제는 성공했는데 화면 갱신이 실패해도 성공으로 알린다', async () => {
    mockNicknamePurge.mockResolvedValue({ deleted: 2 });
    mockRevalidate.mockImplementationOnce(() => {
      throw new Error('revalidate failed');
    });
    const { purgeNicknameLogAction } = await import('./actions');

    await expect(purgeNicknameLogAction(null, form('7'))).resolves.toEqual({ deleted: 2 });
  });

  it('0일은 프로시저가 거부한 메시지를 그대로 돌려준다', async () => {
    mockNicknamePurge.mockRejectedValue(
      new TRPCError({ code: 'BAD_REQUEST', message: '삭제 기간은 1일 이상이어야 합니다.' }),
    );
    const { purgeNicknameLogAction } = await import('./actions');
    const res = await purgeNicknameLogAction(null, form('0'));
    expect(res).toEqual({ error: '삭제 기간은 1일 이상이어야 합니다.' });
  });
});
