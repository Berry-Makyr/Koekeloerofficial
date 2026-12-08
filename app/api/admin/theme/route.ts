import { NextRequest, NextResponse } from 'next/server';
import { mergeSiteTheme } from '@/lib/theme';
import { savePersistedTheme } from '@/lib/theme-server';
import type { SiteTheme } from '@/types';
import { requireAdminAuth } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    if (!body?.theme || typeof body.theme !== 'object') {
      return NextResponse.json({ error: 'theme object is required' }, { status: 400 });
    }
    const theme = mergeSiteTheme(body.theme as Partial<SiteTheme>);
    const saved = await savePersistedTheme(theme);

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'THEME_UPDATED',
      entityType: 'SiteConfig',
      entityId: 'default',
      newValue: saved,
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ theme: saved, message: 'Theme saved' });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Theme PUT error:', error);
    return NextResponse.json({ error: 'Failed to save theme' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}
