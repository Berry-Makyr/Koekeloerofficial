import { NextResponse } from 'next/server';
import { getPersistedMarketing } from '@/lib/marketing-content-server';

export async function GET() {
  try {
    const marketing = await getPersistedMarketing();
    return NextResponse.json(
      { marketing },
      {
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error) {
    console.error('Public marketing fetch error:', error);
    return NextResponse.json({ marketing: null }, { status: 200 });
  }
}
