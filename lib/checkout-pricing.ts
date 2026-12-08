import { DeliveryMethod, DiscountType, Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { products as catalogProducts } from '@/data/products';
import { ACTIVE_PROMOTION } from '@/data/promotion';
import { getDeliveryFee } from '@/lib/delivery';
import { getPersistedStoreSettings } from '@/lib/store-settings-server';

export type QuoteCartItemInput = {
  productId: string;
  variantId?: string;
  quantity: number;
};

export type QuotedCartItem = {
  productId: string;
  variantId: string | null;
  categoryId: string | null;
  name: string;
  variantTitle: string | null;
  sku: string | null;
  unitPrice: number;
  quantity: number;
  totalPrice: number;
  image: string | null;
  availableStock: number | null;
  trackInventory: boolean;
  source: 'database' | 'catalog';
};

export type CartQuote = {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  items: QuotedCartItem[];
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  couponCode: string | null;
  deliveryMethod: DeliveryMethod;
};

type DbProductRow = {
  id: string;
  name: string;
  price: number;
  sku: string | null;
  images: string[];
  isActive: boolean;
  trackInventory: boolean;
  totalStock: number;
  categoryId: string;
  variants: Array<{
    id: string;
    title: string;
    sku: string;
    priceAdjustment: number;
    stockQuantity: number;
    isActive: boolean;
    attributes: Prisma.JsonValue;
  }>;
};

function imageFromVariant(product: DbProductRow, variantId: string): string | null {
  const attributes = product.variants.find((v) => v.id === variantId)?.attributes;
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) return null;
  const image = attributes.image;
  return typeof image === 'string' ? image : null;
}

function resolveCatalogProduct(productId: string) {
  return catalogProducts.find((p) => p.id === productId);
}

async function resolveCouponDiscount(
  code: string | undefined,
  subtotal: number,
  lineItems: Array<{ productId: string; categoryId: string | null; totalPrice: number }>,
  customer?: { userId?: string | null; email?: string | null }
): Promise<{ amount: number; code: string | null; errors: string[] }> {
  const errors: string[] = [];
  if (!code?.trim()) return { amount: 0, code: null, errors };

  const normalized = code.trim().toUpperCase();

  if (ACTIVE_PROMOTION && ACTIVE_PROMOTION.code === normalized) {
    const amount = Math.min(
      subtotal,
      Math.round(((subtotal * ACTIVE_PROMOTION.discountPercent) / 100) * 100) / 100
    );
    return { amount, code: normalized, errors };
  }

  try {
    const promo = await prisma.promotion.findFirst({
      where: { code: normalized, isActive: true },
    });
    if (!promo) {
      errors.push(`Promotion code "${normalized}" is not valid.`);
      return { amount: 0, code: null, errors };
    }
    const now = new Date();
    if (promo.startDate && promo.startDate > now) {
      errors.push(`Promotion code "${normalized}" is not active yet.`);
      return { amount: 0, code: null, errors };
    }
    if (promo.endDate && promo.endDate < now) {
      errors.push(`Promotion code "${normalized}" has expired.`);
      return { amount: 0, code: null, errors };
    }
    if (subtotal < promo.minOrderAmount) {
      errors.push(
        `Promotion requires a minimum subtotal of R${promo.minOrderAmount.toFixed(2)}.`
      );
      return { amount: 0, code: null, errors };
    }
    if (promo.maxUses != null && promo.usedCount >= promo.maxUses) {
      errors.push(`Promotion code "${normalized}" has reached its usage limit.`);
      return { amount: 0, code: null, errors };
    }

    if (promo.perUserLimit != null && promo.perUserLimit > 0) {
      const email = customer?.email?.toLowerCase().trim();
      const userId = customer?.userId || undefined;
      if (email || userId) {
        const priorUses = await prisma.order.count({
          where: {
            couponCode: normalized,
            paymentStatus: { in: ['PENDING', 'PAID', 'AUTHORIZED'] },
            OR: [
              ...(userId ? [{ userId }] : []),
              ...(email ? [{ customerEmail: email }] : []),
            ],
          },
        });
        if (priorUses >= promo.perUserLimit) {
          errors.push(`Promotion code "${normalized}" has already been used on your account.`);
          return { amount: 0, code: null, errors };
        }
      }
    }

    let eligibleSubtotal = subtotal;
    const productFilter = promo.eligibleProductIds || [];
    const categoryFilter = promo.eligibleCategoryIds || [];
    if (productFilter.length > 0 || categoryFilter.length > 0) {
      eligibleSubtotal = lineItems
        .filter(
          (li) =>
            (productFilter.length > 0 && productFilter.includes(li.productId)) ||
            (categoryFilter.length > 0 &&
              li.categoryId != null &&
              categoryFilter.includes(li.categoryId))
        )
        .reduce((sum, li) => sum + li.totalPrice, 0);
      if (eligibleSubtotal <= 0) {
        errors.push(`Promotion code "${normalized}" does not apply to items in your cart.`);
        return { amount: 0, code: null, errors };
      }
    }

    let amount = 0;
    if (promo.type === DiscountType.PERCENTAGE) {
      amount = Math.round(((eligibleSubtotal * promo.value) / 100) * 100) / 100;
    } else {
      amount = promo.value;
    }
    amount = Math.min(eligibleSubtotal, Math.max(0, amount));
    return { amount, code: normalized, errors };
  } catch {
    errors.push(`Promotion code "${normalized}" could not be verified.`);
    return { amount: 0, code: null, errors };
  }
}

/**
 * Server-side cart quote: prices, stock, discount, delivery.
 * Never trust client-provided money values.
 */
export async function quoteCart(input: {
  items: QuoteCartItemInput[];
  deliveryMethod?: DeliveryMethod;
  couponCode?: string;
  customer?: { userId?: string | null; email?: string | null };
}): Promise<CartQuote> {
  const deliveryMethod = input.deliveryMethod ?? DeliveryMethod.COURIER_STANDARD;
  const errors: string[] = [];
  const warnings: string[] = [];
  const items: QuotedCartItem[] = [];
  let subtotal = 0;

  if (!input.items?.length) {
    return {
      isValid: false,
      errors: ['Cart is empty.'],
      warnings,
      items: [],
      subtotal: 0,
      discountAmount: 0,
      shippingFee: getDeliveryFee(deliveryMethod),
      totalAmount: getDeliveryFee(deliveryMethod),
      couponCode: null,
      deliveryMethod,
    };
  }

  const productIds = [...new Set(input.items.map((i) => i.productId))];

  let dbProducts: DbProductRow[] = [];
  try {
    dbProducts = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { variants: true },
    });
  } catch {
    warnings.push('Live inventory lookup unavailable. Using catalogue fallback where needed.');
  }

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  for (const item of input.items) {
    if (!item.quantity || item.quantity < 1) {
      errors.push('Each item must have a quantity of at least 1.');
      continue;
    }

    const dbProduct = productMap.get(item.productId);
    const catalogProduct = resolveCatalogProduct(item.productId);

    if (dbProduct && !dbProduct.isActive) {
      errors.push(`"${dbProduct.name}" is no longer available.`);
      continue;
    }

    if (!dbProduct && !catalogProduct) {
      errors.push(`A product in your cart is no longer available (${item.productId}).`);
      continue;
    }

    if (!dbProduct && catalogProduct) {
      // Catalogue is database-backed. Static file is emergency fallback only.
      if (process.env.ALLOW_STATIC_CATALOG_CHECKOUT !== 'true') {
        errors.push(
          `"${catalogProduct.name}" is not available in the live catalogue. Please refresh and try again.`
        );
        continue;
      }
      if (catalogProduct.stockStatus === 'out_of_stock') {
        errors.push(`"${catalogProduct.name}" is out of stock.`);
        continue;
      }
      const available =
        typeof catalogProduct.stockCount === 'number' ? catalogProduct.stockCount : null;
      if (available != null && available < item.quantity) {
        errors.push(
          `Insufficient stock for "${catalogProduct.name}". Only ${available} available.`
        );
        continue;
      }

      const unitPrice = catalogProduct.price;
      const totalPrice = unitPrice * item.quantity;
      subtotal += totalPrice;
      items.push({
        productId: catalogProduct.id,
        variantId: null,
        categoryId: null,
        name: catalogProduct.name,
        variantTitle: null,
        sku: null,
        unitPrice,
        quantity: item.quantity,
        totalPrice,
        image: catalogProduct.images?.[0] || null,
        availableStock: available,
        trackInventory: available != null,
        source: 'catalog',
      });
      continue;
    }

    // Database product path
    const product = dbProduct!;
    let unitPrice = product.price;
    let variantTitle: string | null = null;
    let sku = product.sku;
    let availableStock = product.totalStock;
    let variantId: string | null = null;

    if (item.variantId) {
      const variant = product.variants.find((v) => v.id === item.variantId && v.isActive);
      if (!variant) {
        errors.push(`Selected option for "${product.name}" is no longer available.`);
        continue;
      }
      unitPrice += variant.priceAdjustment;
      variantTitle = variant.title;
      sku = variant.sku;
      availableStock = variant.stockQuantity;
      variantId = variant.id;
    }

    if (product.trackInventory && availableStock < item.quantity) {
      errors.push(
        `Insufficient stock for "${product.name}${variantTitle ? ` (${variantTitle})` : ''}". Only ${availableStock} left.`
      );
      continue;
    }

    const totalPrice = unitPrice * item.quantity;
    subtotal += totalPrice;
    items.push({
      productId: product.id,
      variantId,
      categoryId: product.categoryId,
      name: product.name,
      variantTitle,
      sku,
      unitPrice,
      quantity: item.quantity,
      totalPrice,
      image: (variantId ? imageFromVariant(product, variantId) : null) || product.images?.[0] || null,
      availableStock: product.trackInventory ? availableStock : null,
      trackInventory: product.trackInventory,
      source: 'database',
    });
  }

  const coupon = await resolveCouponDiscount(
    input.couponCode,
    subtotal,
    items.map((i) => ({
      productId: i.productId,
      categoryId: i.categoryId,
      totalPrice: i.totalPrice,
    })),
    input.customer
  );
  errors.push(...coupon.errors);

  const discountAmount = coupon.errors.length ? 0 : coupon.amount;

  let shippingFee = getDeliveryFee(deliveryMethod);
  try {
    const settings = await getPersistedStoreSettings();
    if (deliveryMethod === DeliveryMethod.PICKUP_GANSBAAI) {
      shippingFee = settings.delivery.pickupFee;
    } else if (deliveryMethod === DeliveryMethod.COURIER_EXPRESS) {
      shippingFee = settings.delivery.courierExpressFee;
    } else {
      shippingFee = settings.delivery.courierStandardFee;
    }
    if (
      settings.delivery.freeDeliveryThreshold > 0 &&
      deliveryMethod !== DeliveryMethod.PICKUP_GANSBAAI &&
      subtotal - discountAmount >= settings.delivery.freeDeliveryThreshold
    ) {
      shippingFee = 0;
    }
  } catch {
    // keep static fee fallback
  }

  const totalAmount = Math.max(0, Math.round((subtotal - discountAmount + shippingFee) * 100) / 100);

  return {
    isValid: errors.length === 0 && items.length > 0,
    errors,
    warnings,
    items,
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount,
    shippingFee,
    totalAmount,
    couponCode: coupon.errors.length ? null : coupon.code,
    deliveryMethod,
  };
}
