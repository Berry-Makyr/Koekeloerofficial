import { NextResponse } from 'next/server';
import { getPersistedStoreSettings } from '@/lib/store-settings-server';

/** Public storefront settings — no secrets. */
export async function GET() {
  try {
    const settings = await getPersistedStoreSettings();
    return NextResponse.json({
      stores: settings.stores,
      contact: settings.contact,
      social: settings.social,
      delivery: settings.delivery,
      promoBanner: settings.promoBanner.enabled ? settings.promoBanner : null,
    });
  } catch (error) {
    console.error('Public settings error:', error);
    return NextResponse.json({ error: 'Failed to load store settings' }, { status: 500 });
  }
}
