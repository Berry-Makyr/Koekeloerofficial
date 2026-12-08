export type PaymentProviderId = 'PAYFAST' | 'OZOW' | 'SNAPSCAN';

export type PaymentMethodPublic = {
  id: PaymentProviderId;
  label: string;
  description: string;
  badges: string[];
};

export type CheckoutRedirect =
  | { type: 'form_post'; processUrl: string; fields: Record<string, string> }
  | { type: 'redirect'; url: string }
  | {
      type: 'qr';
      qrImageUrl: string;
      deepLinkUrl: string;
      instructions: string;
    };

export type CreateCheckoutInput = {
  orderNumber: string;
  amount: number;
  customerEmail: string;
  customerName: string;
  customerPhone?: string | null;
  statusToken: string;
  itemName: string;
};

export type CreateCheckoutResult = {
  provider: PaymentProviderId;
  redirect: CheckoutRedirect;
  providerPaymentId?: string | null;
  metadata?: Record<string, unknown>;
};
