import { SignJWT, jwtVerify } from 'jose';
import { resolveJwtSecret } from '@/lib/security';

const STATUS_SECRET = resolveJwtSecret(
  process.env.JWT_SECRET,
  'JWT_SECRET',
  'koekeloer_customer_dev_only_secret_change_me'
);

/** Short-lived token proving the caller received the PayFast return URL for this order. */
export async function signOrderStatusToken(orderNumber: string): Promise<string> {
  return new SignJWT({ orderNumber, purpose: 'order_status' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('48h')
    .sign(STATUS_SECRET);
}

export async function verifyOrderStatusToken(
  token: string,
  orderNumber: string
): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, STATUS_SECRET);
    return (
      payload.purpose === 'order_status' &&
      typeof payload.orderNumber === 'string' &&
      payload.orderNumber === orderNumber
    );
  } catch {
    return false;
  }
}
