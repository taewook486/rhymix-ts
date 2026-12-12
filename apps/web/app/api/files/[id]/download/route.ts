/**
 * GET /api/files/[id]/download?variant=thumb|small|medium|large|original
 *
 * @MX:NOTE [AUTO]: SPEC-FILE-001 REQ-FILE-076
 */
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { getStorage } from '@rhymix-ts/file';
import { pointHooks } from '@rhymix-ts/point';
import { canReadAttachment, getAccessSession } from '@/app/api/files/_lib/can-read-attachment';

/** 허용되는 이미지 변형. 그 외 값은 저장소 키를 만드는 데 쓰지 않는다. */
const ALLOWED_VARIANTS = new Set(['thumb', 'small', 'medium', 'large', 'original']);

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const fileId = parseInt(id, 10);
  if (isNaN(fileId)) {
    return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
  }

  const variant = req.nextUrl.searchParams.get('variant') ?? 'original';
  if (!ALLOWED_VARIANTS.has(variant)) {
    return NextResponse.json({ error: 'Invalid variant' }, { status: 400 });
  }

  const attachment = await prisma.fileAttachment.findUnique({
    where: { id: fileId, isvalid: true },
  });
  if (!attachment) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // 글 보기 화면과 같은 규칙. 거부는 없는 파일과 구분되지 않도록 같은 404.
  const session = await getAccessSession();
  if (!(await canReadAttachment(attachment, session))) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // SPEC-LEGACY-PARITY-002 REQ-MEMB-012·015: 원본 다운로드만 지급·차감·제한. 이미지 축소본은 제외.
  if (variant === 'original') {
    const point = await pointHooks.onFileDownload(prisma, {
      downloaderId: session?.user.id ?? null,
      isAdmin: session?.user.isAdmin ?? false,
      attachment,
    });
    if (!point.allowed) {
      return NextResponse.json(
        { error: '포인트가 부족합니다', shortfall: point.shortfall },
        { status: 403 },
      );
    }
  }

  const storage = getStorage();
  const storageKey =
    variant === 'original'
      ? attachment.storageKey
      : `${attachment.storageKey}.${variant}.webp`;

  // For local backend: stream directly
  if (storage.streamRead) {
    const stream = storage.streamRead(storageKey);
    if (!stream) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    const { ReadableStream } = await import('node:stream/web');
    const { Readable } = await import('node:stream');
    const webStream = Readable.toWeb(stream) as ReadableStream;
    return new NextResponse(webStream, {
      headers: {
        'Content-Type': variant === 'original' ? attachment.mimeType : 'image/webp',
        'Content-Disposition': `inline; filename="${encodeURIComponent(attachment.sourceFilename)}"`,
        // 감사 결함 D6 — 콘텐츠 스니핑 방지 (저장된 본문의 임의 해석 차단)
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // For S3 backend: redirect to presigned URL
  const url = await storage.getDownloadUrl({ key: storageKey });
  return NextResponse.redirect(url);
}
