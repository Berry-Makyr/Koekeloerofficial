import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { getPersistedStoreSettings, saveStoreSettings } from '@/lib/store-settings-server';
import { mergeStoreSettings } from '@/lib/store-settings';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';

export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    const settings = await getPersistedStoreSettings();
    return NextResponse.json({ settings });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('ADMIN');
    const body = await req.json();
    const previous = await getPersistedStoreSettings();
    const next = mergeStoreSettings(body?.settings ?? body);
    const settings = await saveStoreSettings(next);

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'STORE_SETTINGS_UPDATED',
      entityType: 'SiteConfig',
      entityId: 'default',
      previousValue: previous,
      newValue: settings,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ settings });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Store settings save error:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
