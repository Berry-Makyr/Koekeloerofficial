import { NextRequest, NextResponse } from 'next/server';
import { mergeSiteSeo } from '@/lib/seo';
import { savePersistedSeo } from '@/lib/seo-server';
import type { SiteSeoConfig } from '@/types';
import { requireAdminAuth } from '@/lib/admin-auth';
import { createAuditLog } from '@/lib/audit';
import { adminAuthErrorResponse, auditUserId } from '@/lib/admin-http';

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = await req.json();
    if (!body?.seo || typeof body.seo !== 'object') {
      return NextResponse.json({ error: 'seo object is required' }, { status: 400 });
    }
    const seo = mergeSiteSeo(body.seo as Partial<SiteSeoConfig>);
    const saved = await savePersistedSeo(seo);

    await createAuditLog({
      userId: auditUserId(admin.id),
      action: 'SEO_UPDATED',
      entityType: 'SiteConfig',
      entityId: 'default',
      newValue: { updatedKeys: Object.keys(body.seo) },
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ seo: saved, message: 'SEO settings saved' });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('SEO PUT error:', error);
    return NextResponse.json({ error: 'Failed to save SEO settings' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return PUT(req);
}
