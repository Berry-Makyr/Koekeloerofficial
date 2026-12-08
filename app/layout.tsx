import type { Metadata } from 'next';
import './globals.css';
import { ShopProvider } from '@/context/ShopContext';
import StorefrontShell from '@/components/layout/StorefrontShell';
import ThemeApplier from '@/components/theme/ThemeApplier';
import { buildPageMetadata, getPersistedSeo } from '@/lib/seo-server';
import { getPersistedThemeConfig } from '@/lib/theme-server';
import {
  googleFontsHrefFromConfig,
  themeConfigToLegacySiteTheme,
  themeRootStyleTag,
} from '@/lib/theme-config';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const viewport = {
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getPersistedSeo();
  return buildPageMetadata({
    seo,
    page: seo.pages.home,
    path: '/',
  });
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const themeConfig = await getPersistedThemeConfig();
  const theme = themeConfigToLegacySiteTheme(themeConfig);
  const fontsHref = googleFontsHrefFromConfig(themeConfig);

  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Critical theme vars before paint — avoids flash of default colours */}
        <style
          id="koekeloer-theme-vars"
          dangerouslySetInnerHTML={{ __html: themeRootStyleTag(themeConfig) }}
        />
        <link id="koekeloer-theme-fonts" href={fontsHref} rel="stylesheet" />
      </head>
      <body className="min-h-screen w-full max-w-full flex flex-col antialiased overflow-x-clip selection:bg-coastal-100 selection:text-coastal-900">
        <ShopProvider initialTheme={theme} initialThemeConfig={themeConfig}>
          <ThemeApplier />
          <StorefrontShell>{children}</StorefrontShell>
        </ShopProvider>
      </body>
    </html>
  );
}
