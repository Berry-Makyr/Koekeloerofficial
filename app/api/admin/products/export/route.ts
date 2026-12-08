import { NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/admin-auth';
import { adminAuthErrorResponse } from '@/lib/admin-http';
import { getSiteUrl } from '@/lib/payments/site-url';
import { buildProductSheetCsv } from '@/lib/product-sheet';
import { loadProductSheetContext } from '@/lib/product-sheet-apply';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    const { products } = await loadProductSheetContext();
    const csv = buildProductSheetCsv(products, getSiteUrl());
    const filename = `koekeloer-products-${new Date().toISOString().slice(0, 10)}.csv`;
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    console.error('Product sheet export error:', error);
    return NextResponse.json({ error: 'Could not export the product sheet' }, { status: 500 });
  }
}
