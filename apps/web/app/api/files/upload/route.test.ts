/**
 * POST /api/files/upload — SPEC-LEGACY-PARITY-002 REQ-MEMB-012 업로드 포인트 호출부.
 *
 * @vitest-environment node
 */
import { describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

const points = vi.hoisted(() => ({ onFileUploaded: vi.fn() }));
vi.mock('@rhymix-ts/point', () => ({ pointHooks: points }));

const prisma = vi.hoisted(() => ({
  fileAttachment: { create: vi.fn(async ({ data }: { data: object }) => ({ id: 7, ...data })) },
}));
vi.mock('@/lib/db/prisma', () => ({ prisma }));
vi.mock('@/lib/auth/config', () => ({ auth: vi.fn(async () => ({ user: { id: 3 } })) }));
vi.mock('@rhymix-ts/file', () => ({
  getStorage: () => ({ write: vi.fn(), delete: vi.fn() }),
  getScanner: () => ({ scan: vi.fn(async () => ({ clean: true })) }),
  assertMimeAllowed: vi.fn(),
  assertSizeAllowed: vi.fn(),
  isImageMimeType: () => false,
  processImage: vi.fn(),
  UnsupportedMimeTypeError: class extends Error {},
  FileTooLargeError: class extends Error {},
}));

import { POST } from './route';

const upload = () => {
  const form = new FormData();
  form.append('file', new File(['x'], 'a.txt', { type: 'text/plain' }));
  return POST({ formData: async () => form } as unknown as NextRequest);
};

describe('POST /api/files/upload — 업로드 포인트', () => {
  it('저장한 첨부를 업로드 훅에 넘긴다', async () => {
    points.onFileUploaded.mockResolvedValue(undefined);
    expect((await upload()).status).toBe(201);
    expect(points.onFileUploaded).toHaveBeenCalledWith(prisma, expect.objectContaining({ id: 7, memberId: '3' }));
  });

  it('지급이 실패해도 업로드는 성공한다', async () => {
    points.onFileUploaded.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await upload()).status).toBe(201);
  });
});
