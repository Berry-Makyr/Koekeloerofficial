import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export const runtime = 'nodejs';

/** Public read of uploaded media assets stored in the database. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!id || id.length > 64) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const asset = await prisma.mediaAsset.findUnique({
      where: { id },
      select: { mimeType: true, data: true, filename: true, byteSize: true },
    });

    if (!asset) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = Buffer.from(asset.data);
    return new NextResponse(body, {
      status: 200,
      headers: {
        'Content-Type': asset.mimeType,
        'Content-Length': String(asset.byteSize || body.length),
        'Cache-Control': 'public, max-age=31536000, immutable',
        'Content-Disposition': `inline; filename="${asset.filename.replace(/"/g, '')}"`,
      },
    });
  } catch (error) {
    console.error('Media GET error:', error);
    return NextResponse.json({ error: 'Failed to load media' }, { status: 500 });
  }
}
