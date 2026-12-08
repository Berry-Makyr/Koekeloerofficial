import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/admin-auth';
import ThemeStudio from '@/components/admin/ThemeStudio';

export const metadata = {
  title: 'Theme Studio | Koekeloer Admin',
  description: 'Design and publish the Koekeloer storefront theme.',
};

export const dynamic = 'force-dynamic';

export default async function AdminThemesPage() {
  const currentAdmin = await getCurrentAdmin();
  if (!currentAdmin) {
    redirect('/admin/login?redirect=/admin/themes&error=admin_auth_required');
  }

  return <ThemeStudio />;
}
