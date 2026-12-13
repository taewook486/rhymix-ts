// SPEC-LEGACY-PARITY-002 REQ-MEMB-011: 관리자 화면의 포인트 단위 표기.
import { prisma } from '@rhymix-ts/db';

/** 사이트에 저장한 포인트 이름. 저장값이 없거나 비었으면 기존 표기 "P". */
export async function getPointName(): Promise<string> {
  const row = await prisma.sitePointConfig.findUnique({ where: { id: 1 }, select: { pointName: true } });
  return row?.pointName.trim() || 'P';
}
