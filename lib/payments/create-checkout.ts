import { createPayFastCheckout } from '@/lib/payments/providers/payfast';
import { createOzowCheckout } from '@/lib/payments/providers/ozow';
import { createSnapScanCheckout } from '@/lib/payments/providers/snapscan';
import type {
  CreateCheckoutInput,
  CreateCheckoutResult,
  PaymentProviderId,
} from '@/lib/payments/types';

export async function createProviderCheckout(
  provider: PaymentProviderId,
  input: CreateCheckoutInput
): Promise<CreateCheckoutResult> {
  switch (provider) {
    case 'PAYFAST':
      return createPayFastCheckout(input);
    case 'OZOW':
      return createOzowCheckout(input);
    case 'SNAPSCAN':
      return createSnapScanCheckout(input);
    default:
      throw new Error(`Unsupported payment provider: ${provider}`);
  }
}
