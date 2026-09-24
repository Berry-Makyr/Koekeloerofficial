import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DeliveryMethod } from '@prisma/client';
import { CheckoutCartItemSchema } from '@/lib/validators';
import { quoteCart } from '@/lib/checkout-pricing';
import { expireStalePendingOrders } from '@/lib/inventory';
import { assertSameOriginMutation } from '@/lib/safe-url';

const ValidateCartRequestSchema = z.object({
  items: z.array(CheckoutCartItemSchema).min(1, 'Cart is empty'),
  couponCode: z.string().optional(),
  deliveryMethod: z.nativeEnum(DeliveryMethod).default(DeliveryMethod.COURIER_STANDARD),
});

/**
 * Server-side cart quote. Client totals are display-only until this (or order create) confirms.
 */
export async function POST(req: NextRequest) {
  try {
    if (!assertSameOriginMutation(req)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    try {
      await expireStalePendingOrders(1);
    } catch (expireError) {
      console.error('Pending order expiry before quote failed:', expireError);
    }

    const body = await req.json();
    const { items, couponCode, deliveryMethod } = ValidateCartRequestSchema.parse(body);

    const quote = await quoteCart({ items, couponCode, deliveryMethod });

    if (!quote.isValid) {
      return NextResponse.json(
        {
          isValid: false,
          errors: quote.errors,
          warnings: quote.warnings,
          subtotal: quote.subtotal,
          discountAmount: quote.discountAmount,
          shippingFee: quote.shippingFee,
          totalAmount: quote.totalAmount,
          items: quote.items,
          couponCode: quote.couponCode,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      isValid: true,
      errors: [],
      warnings: quote.warnings,
      subtotal: quote.subtotal,
      discountAmount: quote.discountAmount,
      shippingFee: quote.shippingFee,
      totalAmount: quote.totalAmount,
      appliedCoupon: quote.couponCode
        ? { code: quote.couponCode, discountAmount: quote.discountAmount }
        : null,
      couponCode: quote.couponCode,
      items: quote.items,
      deliveryMethod: quote.deliveryMethod,
    });
  } catch (error: unknown) {
    console.error('Cart validation error:', error);
    if (error && typeof error === 'object' && 'name' in error && error.name === 'ZodError') {
      const ze = error as { errors?: Array<{ message?: string }> };
      return NextResponse.json(
        { error: ze.errors?.[0]?.message || 'Invalid cart data', isValid: false },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: 'Failed to validate cart totals', isValid: false }, { status: 500 });
  }
}
