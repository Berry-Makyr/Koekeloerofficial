import { requireAdminAuth } from '@/lib/admin-auth';
import { adminAuthErrorResponse } from '@/lib/admin-http';
import { jsonNoStore } from '@/lib/http';
import { getPaymentSetupStatus } from '@/lib/payments/registry';

/** Admin-only readiness flags. Response contains variable names, never secret values. */
export async function GET() {
  try {
    await requireAdminAuth('STAFF');
    return jsonNoStore(getPaymentSetupStatus());
  } catch (error) {
    const auth = adminAuthErrorResponse(error);
    if (auth) return auth;
    return jsonNoStore({ error: 'Failed to load payment status' }, { status: 500 });
  }
}
