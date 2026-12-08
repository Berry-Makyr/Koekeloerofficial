import { NextResponse } from 'next/server';
import { getPublishedThemeConfig } from '@/lib/theme-engine-server';
import { themeConfigToLegacySiteTheme } from '@/lib/theme-config';

export const dynamic = 'force-dynamic';

/** Public: published theme only (full config + legacy projection). */
export async function GET() {
  try {
    const config = await getPublishedThemeConfig();
    return NextResponse.json(
      {
        config,
        theme: themeConfigToLegacySiteTheme(config),
      },
      {
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      }
    );
  } catch (error) {
    console.error('Theme GET error:', error);
    return NextResponse.json({ error: 'Failed to load theme' }, { status: 500 });
  }
}
