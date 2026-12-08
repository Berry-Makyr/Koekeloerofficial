import { NextRequest, NextResponse } from 'next/server';
import { getPersistedSeo } from '@/lib/seo-server';

export async function GET() {
  try {
    const seo = await getPersistedSeo();
    return NextResponse.json({ seo });
  } catch (error) {
    console.error('SEO GET error:', error);
    return NextResponse.json({ error: 'Failed to load SEO settings' }, { status: 500 });
  }
}
