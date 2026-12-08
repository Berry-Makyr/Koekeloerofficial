import {
  buildPayFastPaymentFields,
  getPayFastConfig,
  getPayFastProcessUrl,
} from '@/lib/payfast';
import type { CreateCheckoutInput, CreateCheckoutResult } from '@/lib/payments/types';

export async function createPayFastCheckout(
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  const config = getPayFastConfig();
  if (!config) throw new Error('PayFast is not configured.');

  const fields = buildPayFastPaymentFields({
    config,
    orderNumber: input.orderNumber,
    amount: input.amount,
    itemName: input.itemName,
    customerEmail: input.customerEmail,
    customerName: input.customerName,
    statusToken: input.statusToken,
  });

  return {
    provider: 'PAYFAST',
    redirect: {
      type: 'form_post',
      processUrl: getPayFastProcessUrl(config.sandbox),
      fields,
    },
  };
}
