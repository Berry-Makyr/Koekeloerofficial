import prisma from '@/lib/prisma';
import { defaultStoreSettings, mergeStoreSettings, type StoreSettings } from '@/lib/store-settings';

export async function getPersistedStoreSettings(): Promise<StoreSettings> {
  try {
    const row = await prisma.siteConfig.findUnique({
      where: { id: 'default' },
      select: { storeSettings: true },
    });
    return mergeStoreSettings(row?.storeSettings);
  } catch {
    return defaultStoreSettings();
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<StoreSettings> {
  const merged = mergeStoreSettings(settings);
  await prisma.siteConfig.upsert({
    where: { id: 'default' },
    create: {
      id: 'default',
      seo: {},
      storeSettings: merged as object,
    },
    update: {
      storeSettings: merged as object,
    },
  });
  return merged;
}
