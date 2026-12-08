import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import {
  mergeMarketing,
  savePersistedMarketing,
} from '@/lib/marketing-content-server';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';

export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    const { getPersistedMarketing } = await import('@/lib/marketing-content-server');
    const marketing = await getPersistedMarketing();
    return NextResponse.json({ marketing });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to load marketing content' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    const next = mergeMarketing(body?.marketing ?? body);
    const marketing = await savePersistedMarketing(next);

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'MARKETING_CONTENT_UPDATED',
      entityType: 'SiteConfig',
      entityId: 'default',
      newValue: marketing,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ marketing });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Marketing save error:', error);
    return NextResponse.json({ error: 'Failed to save marketing content' }, { status: 500 });
  }
}
