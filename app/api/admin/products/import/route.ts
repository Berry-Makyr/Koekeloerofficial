import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminAuth } from '@/lib/admin-auth';
import { adminAuthErrorResponse, auditUserId, zodErrorMessage } from '@/lib/admin-http';
import { getSiteUrl } from '@/lib/payments/site-url';
import { planProductImport, publicProductSheetPlan } from '@/lib/product-sheet';
import { applyProductSheetPlan, loadProductSheetContext, ProductSheetApplyError } from '@/lib/product-sheet-apply';

export const dynamic = 'force-dynamic';

const ImportSchema = z.object({
  csv: z.string().min(1).max(4_000_000),
  apply: z.boolean().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireAdminAuth('STAFF');
    const body = ImportSchema.parse(await req.json());
    const context = await loadProductSheetContext();
    const plan = planProductImport({
      csv: body.csv,
      siteUrl: getSiteUrl(),
      products: context.products,
      categories: context.categories,
    });
    const preview = publicProductSheetPlan(plan);

    if (!body.apply) {
      return NextResponse.json(preview);
    }
    if (!plan.canApply) {
      return NextResponse.json(
        { ...preview, error: 'Fix the sheet before importing.' },
        { status: 400 }
      );
    }

    const result = await applyProductSheetPlan({
      plan,
      userId: auditUserId(admin.id),
      ipAddress: req.headers.get('x-forwarded-for') || null,
      userAgent: req.headers.get('user-agent') || null,
    });

    return NextResponse.json({ ...preview, result });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    const zodMsg = zodErrorMessage(error);
    if (zodMsg) return NextResponse.json({ error: zodMsg }, { status: 400 });
    if (error instanceof ProductSheetApplyError) {
      return NextResponse.json({ error: error.message, applied: error.applied }, { status: 409 });
    }
    console.error('Product sheet import error:', error);
    return NextResponse.json({ error: 'Could not import the product sheet' }, { status: 500 });
  }
}
