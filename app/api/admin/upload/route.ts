import { NextRequest, NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { requireAdminAuth } from '@/lib/admin-auth';
import { extensionForImageMime, sniffImageMime } from '@/lib/image-sniff';
import { assertSameOriginMutation } from '@/lib/safe-url';
import { auditUserId } from '@/lib/admin-http';
import prisma from '@/lib/prisma';

const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Admin image uploads.
 * 1) Vercel Blob when BLOB_READ_WRITE_TOKEN is set
 * 2) Otherwise Neon MediaAsset rows served at /api/media/[id] (survives deploys)
 */
export async function POST(req: NextRequest) {
  try {
    if (!assertSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Invalid request origin' }, { status: 403 });
    }
    const admin = await requireAdminAuth('STAFF');

    const form = await req.formData();
    const file = form.get('file');

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'Image must be under 4MB' }, { status: 400 });
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const detected = sniffImageMime(bytes);
    if (!detected) {
      return NextResponse.json(
        { error: 'Only JPG, PNG, WebP, and GIF images are allowed' },
        { status: 400 }
      );
    }

    if (file.type && file.type !== detected && file.type !== 'application/octet-stream') {
      return NextResponse.json(
        { error: 'File content does not match declared image type' },
        { status: 400 }
      );
    }

    const ext = extensionForImageMime(detected);
    const safeName = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN;

    if (blobToken) {
      const blob = await put(`koekeloer/uploads/${safeName}`, bytes, {
        access: 'public',
        contentType: detected,
        token: blobToken,
        addRandomSuffix: false,
      });
      return NextResponse.json({
        url: blob.url,
        name: safeName,
        storage: 'blob',
      });
    }

    const asset = await prisma.mediaAsset.create({
      data: {
        filename: safeName,
        mimeType: detected,
        byteSize: bytes.length,
        data: bytes,
        createdById: auditUserId(admin.id),
      },
    });

    return NextResponse.json({
      url: `/api/media/${asset.id}`,
      name: safeName,
      storage: 'database',
    });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('UNAUTHORIZED')) {
      return NextResponse.json({ error: 'Admin authentication required' }, { status: 401 });
    }
    if (error instanceof Error && error.message.startsWith('FORBIDDEN')) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }
    console.error('Admin image upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}
