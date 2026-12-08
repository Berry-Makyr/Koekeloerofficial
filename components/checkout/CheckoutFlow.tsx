'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Truck,
  CreditCard,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  ArrowLeft,
  ArrowRight,
  Lock,
  Phone,
  Copy,
  Check,
  Minus,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { formatZAR, cn } from '@/lib/utils';
import { lineStockCap, selectedUnitPrice, selectedVariantId, selectedVariantImage } from '@/lib/variant-price';
import {
  DELIVERY_OPTIONS,
  deliveryMethodFromUiId,
  getDeliveryFee,
} from '@/lib/delivery';
import { DeliveryMethod } from '@prisma/client';
import { whatsappLink } from '@/lib/store-info';
import { usePublicSettings } from '@/lib/use-store-locations';

const SA_PROVINCES = [
  'Western Cape',
  'Gauteng',
  'KwaZulu-Natal',
  'Eastern Cape',
  'Free State',
  'Limpopo',
  'Mpumalanga',
  'North West',
  'Northern Cape',
];

type CheckoutStep = 1 | 2 | 3 | 4;

type ServerQuote = {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  totalAmount: number;
  couponCode: string | null;
  warnings?: string[];
  items?: Array<{ productId: string; unitPrice: number; quantity: number; name: string }>;
};

export default function CheckoutFlow() {
  const { contact } = usePublicSettings();
  const {
    cart,
    cartSubtotal,
    discountAmount,
    activeCoupon,
    clearCart,
    updateQuantity,
    removeFromCart,
  } = useShop();

  const [step, setStep] = useState<CheckoutStep>(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const submitLock = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [orderTotals, setOrderTotals] = useState<ServerQuote | null>(null);
  const [lifecycleNote, setLifecycleNote] = useState('pending_payment');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const [serverQuote, setServerQuote] = useState<ServerQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [paymentMethods, setPaymentMethods] = useState<
    Array<{ id: string; label: string; description: string; badges: string[] }>
  >([]);
  const [paymentMethod, setPaymentMethod] = useState<string>('');
  const [snapQr, setSnapQr] = useState<{
    orderNumber: string;
    statusToken: string;
    qrImageUrl: string;
    deepLinkUrl: string;
    instructions: string;
    total: number;
  } | null>(null);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    suburb: '',
    city: '',
    province: 'Western Cape',
    postalCode: '',
    notes: '',
    shippingMethod: 'courier-standard',
  });

  const deliveryMethod = deliveryMethodFromUiId(formData.shippingMethod);
  const needsAddress = deliveryMethod !== DeliveryMethod.PICKUP_GANSBAAI;
  const clientShippingCost = getDeliveryFee(deliveryMethod);

  const displaySubtotal = serverQuote?.subtotal ?? cartSubtotal;
  const displayDiscount = serverQuote?.discountAmount ?? discountAmount;
  const displayShipping = serverQuote?.shippingFee ?? clientShippingCost;
  const displayTotal =
    serverQuote?.totalAmount ?? Math.max(0, cartSubtotal - discountAmount + clientShippingCost);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setServerQuote(null);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/payments/methods', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        const methods = Array.isArray(data.methods) ? data.methods : [];
        setPaymentMethods(methods);
        setPaymentMethod((prev) => prev || data.defaultMethod || methods[0]?.id || '');
      } catch {
        if (!cancelled) setPaymentMethods([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const cartPayload = useMemo(
    () =>
      cart.map((item) => ({
        productId: item.product.id,
        variantId: selectedVariantId(item.product, item.selectedVariant),
        quantity: item.quantity,
      })),
    [cart]
  );

  const refreshServerQuote = async () => {
    if (cart.length === 0) return null;
    setQuoteLoading(true);
    setQuoteError(null);
    try {
      const res = await fetch('/api/checkout/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartPayload,
          couponCode: activeCoupon || undefined,
          deliveryMethod,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.isValid === false) {
        const message =
          data.errors?.[0] || data.error || 'Could not validate cart totals. Please review your items.';
        setQuoteError(message);
        setServerQuote(null);
        return null;
      }
      const quote: ServerQuote = {
        subtotal: data.subtotal,
        discountAmount: data.discountAmount,
        shippingFee: data.shippingFee,
        totalAmount: data.totalAmount,
        couponCode: data.couponCode || null,
        warnings: data.warnings,
        items: data.items,
      };
      setServerQuote(quote);
      return quote;
    } catch {
      setQuoteError('Network error while validating your cart.');
      setServerQuote(null);
      return null;
    } finally {
      setQuoteLoading(false);
    }
  };

  useEffect(() => {
    if (step === 4 && cart.length > 0) {
      void refreshServerQuote();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, deliveryMethod, activeCoupon, cartPayload]);

  const goToStep = (next: CheckoutStep) => {
    setCheckoutError(null);
    setStep(next);
  };

  const handleCompleteOrder = async () => {
    if (submitLock.current) return;
    submitLock.current = true;
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
    setIsProcessing(true);
    setCheckoutError(null);

    try {
      const quote = serverQuote || (await refreshServerQuote());
      if (!quote) {
        setIsProcessing(false);
        submitLock.current = false;
        return;
      }

      const orderPayload = {
        customerName: `${formData.firstName} ${formData.lastName}`.trim(),
        customerEmail: formData.email,
        customerPhone: formData.phone,
        deliveryMethod,
        shippingAddress: needsAddress
          ? {
              recipientName: `${formData.firstName} ${formData.lastName}`.trim(),
              phone: formData.phone,
              addressLine1: formData.address,
              suburb: formData.suburb || undefined,
              city: formData.city,
              province: formData.province,
              postalCode: formData.postalCode,
              country: 'South Africa',
              isDefault: true,
            }
          : undefined,
        items: cartPayload,
        couponCode: activeCoupon || undefined,
        customerNotes: formData.notes || undefined,
        paymentMethod: paymentMethod || undefined,
        idempotencyKey: idempotencyKeyRef.current,
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderPayload),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.code === 'idempotency_consumed') {
          idempotencyKeyRef.current = crypto.randomUUID();
        }
        setCheckoutError(data.error || 'Could not create your order. Please try again.');
        setIsProcessing(false);
        submitLock.current = false;
        return;
      }

      setOrderId(data.order?.orderNumber || '');
      setOrderTotals({
        subtotal: data.order?.subtotal ?? quote.subtotal,
        discountAmount: data.order?.discountAmount ?? quote.discountAmount,
        shippingFee: data.order?.shippingAmount ?? quote.shippingFee,
        totalAmount: data.order?.totalAmount ?? quote.totalAmount,
        couponCode: data.order?.couponCode ?? quote.couponCode,
      });
      setLifecycleNote(data.order?.lifecycleStatus || 'pending_payment');

      const fields = data.payment?.fields as Record<string, string> | undefined;
      const processUrl = data.payment?.processUrl as string | undefined;
      const redirectUrl = data.payment?.redirectUrl as string | undefined;
      const redirectType = data.payment?.redirectType as string | undefined;

      if (fields && processUrl) {
        clearCart();
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = processUrl;
        form.style.display = 'none';
        Object.entries(fields).forEach(([key, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = String(value ?? '');
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        return;
      }

      if (redirectType === 'redirect' && redirectUrl) {
        clearCart();
        window.location.href = redirectUrl;
        return;
      }

      if (redirectType === 'qr' && data.payment?.qrImageUrl) {
        clearCart();
        setSnapQr({
          orderNumber: data.order?.orderNumber || '',
          statusToken: data.order?.statusToken || '',
          qrImageUrl: String(data.payment.qrImageUrl),
          deepLinkUrl: String(data.payment.deepLinkUrl || ''),
          instructions: String(data.payment.instructions || ''),
          total: data.order?.totalAmount ?? quote.totalAmount,
        });
        setIsProcessing(false);
        submitLock.current = false;
        return;
      }

      // Order created; payment provider not redirected (still pending_payment — never fake paid)
      clearCart();
      setOrderComplete(true);
      setIsProcessing(false);
      submitLock.current = false;
    } catch (e) {
      console.error('Order submission error:', e);
      setCheckoutError('Network error while placing your order. Please try again.');
      setIsProcessing(false);
      submitLock.current = false;
    }
  };

  const copyOrderDetails = () => {
    const text = `*Koekeloer Order*\nOrder: ${orderId}\nCustomer: ${formData.firstName} ${formData.lastName}\nTotal: ${formatZAR(orderTotals?.totalAmount ?? displayTotal)}\nStatus: ${lifecycleNote}`;
    navigator.clipboard?.writeText(text);
    setCopiedOrder(true);
    setTimeout(() => setCopiedOrder(false), 2500);
  };

  if (cart.length === 0 && !orderComplete && !snapQr) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-sand-100 flex items-center justify-center text-driftwood-400 mb-4">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h2 className="font-serif text-2xl font-bold text-driftwood-900">Your cart is empty</h2>
        <p className="text-xs sm:text-sm text-driftwood-500 mt-2 max-w-sm">
          Add some lovely decor or boutique items before proceeding to checkout.
        </p>
        <Link
          href="/shop"
          className="mt-6 bg-coastal-800 hover:bg-coastal-900 text-white font-semibold text-xs px-6 py-3 rounded-xl transition"
        >
          Explore Shop
        </Link>
      </div>
    );
  }

  if (snapQr) {
    return (
      <div className="py-12 sm:py-20 bg-sand-50 min-h-screen">
        <div className="max-w-lg mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-3xl p-8 border border-sand-200 shadow-lift text-center space-y-5">
            <div className="w-16 h-16 rounded-full bg-sand-100 text-coastal-800 flex items-center justify-center mx-auto">
              <CreditCard className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-bold text-driftwood-950">Pay with SnapScan</h2>
              <p className="text-xs text-driftwood-500">
                Order <strong>{snapQr.orderNumber}</strong> · {formatZAR(snapQr.total)}
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={snapQr.qrImageUrl}
              alt="SnapScan payment QR code"
              className="mx-auto w-56 h-56 object-contain rounded-2xl border border-sand-200 bg-white"
            />
            <p className="text-xs text-driftwood-600 leading-relaxed">{snapQr.instructions}</p>
            {snapQr.deepLinkUrl && (
              <a
                href={snapQr.deepLinkUrl}
                className="inline-flex items-center justify-center w-full py-3 rounded-xl bg-coastal-800 text-white text-xs font-bold"
              >
                Open SnapScan
              </a>
            )}
            <Link
              href={`/checkout/return?order=${encodeURIComponent(snapQr.orderNumber)}&st=${encodeURIComponent(snapQr.statusToken)}`}
              className="inline-flex items-center justify-center w-full py-3 rounded-xl border border-sand-300 text-driftwood-800 text-xs font-semibold"
            >
              I&apos;ve paid. Check status
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (orderComplete) {
    return (
      <div className="py-12 sm:py-20 bg-sand-50 min-h-screen">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-sand-200 shadow-lift text-center space-y-6">
            <div className="w-20 h-20 rounded-full bg-sand-100 text-coastal-800 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <span className="text-xs uppercase tracking-widest font-bold text-coastal-800 bg-coastal-50 px-3 py-1 rounded-full border border-coastal-200">
                Order placed · Pending payment
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl font-bold text-driftwood-950">
                Thank you, {formData.firstName}!
              </h1>
              <p className="text-xs sm:text-sm text-driftwood-600 max-w-md mx-auto">
                Your order <strong>#{orderId}</strong> is reserved. Payment has not been confirmed yet.
                Complete payment when prompted, or contact the showroom if you need help.
              </p>
            </div>

            <div className="bg-sand-50 rounded-2xl p-6 text-left border border-sand-200 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-driftwood-500">Order reference</span>
                <span className="font-mono font-bold text-coastal-900">#{orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-driftwood-500">Status</span>
                <span className="font-semibold text-driftwood-900">{lifecycleNote}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-sand-200 text-sm font-bold">
                <span>Amount due</span>
                <span className="text-coastal-900">
                  {formatZAR(orderTotals?.totalAmount ?? displayTotal)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={copyOrderDetails}
                className="px-5 py-2.5 rounded-xl border border-sand-300 text-driftwood-800 text-xs font-semibold hover:bg-sand-100 flex items-center gap-1.5 transition"
              >
                {copiedOrder ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedOrder ? 'Copied' : 'Copy summary'}</span>
              </button>
              <a
                href={whatsappLink(contact.whatsapp, `Hi Koekeloer, I placed order #${orderId} and need help with payment.`) || 'https://wa.me/27787030250'}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Phone className="w-4 h-4" />
                WhatsApp the shop
              </a>
              <Link
                href="/shop"
                className="px-5 py-2.5 rounded-xl bg-coastal-800 hover:bg-coastal-900 text-white text-xs font-semibold transition"
              >
                Continue browsing
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    { num: 1 as const, label: '1. Cart' },
    { num: 2 as const, label: '2. Details' },
    { num: 3 as const, label: '3. Delivery' },
    { num: 4 as const, label: '4. Payment' },
  ];

  return (
    <div className="py-8 sm:py-14 bg-sand-50/70 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1 text-xs text-driftwood-600 hover:text-coastal-800 mb-2 font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Shop</span>
          </Link>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-driftwood-950">
            Secure Checkout
          </h1>
          <p className="text-xs text-driftwood-500 mt-1">
            Guest checkout is welcome. No account required. Prices and stock are confirmed on our servers.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-8">
          {steps.map((s) => (
            <div
              key={s.num}
              onClick={() => s.num < step && goToStep(s.num)}
              className={cn(
                'p-3 sm:p-4 rounded-xl border text-xs font-semibold transition-all flex items-center justify-center text-center',
                step === s.num
                  ? 'bg-coastal-900 text-white border-coastal-900 shadow-sm'
                  : step > s.num
                    ? 'bg-white text-coastal-800 border-coastal-300 cursor-pointer hover:bg-coastal-50'
                    : 'bg-white text-driftwood-400 border-sand-200'
              )}
            >
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-8 border border-sand-200 shadow-soft">
            {step === 1 && (
              <div className="space-y-5">
                <h2 className="font-serif text-xl font-bold text-driftwood-950 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-coastal-700" />
                  <span>Review your cart</span>
                </h2>
                <div className="space-y-4">
                  {cart.map((item) => {
                    const variantKey = item.selectedVariant
                      ? Object.entries(item.selectedVariant)
                          .map(([k, v]) => `${k}:${v}`)
                          .join('|')
                      : 'default';
                    const maxStock = lineStockCap(item.product, item.selectedVariant);
                    return (
                      <div
                        key={`${item.product.id}-${variantKey}`}
                        className="flex gap-3 pb-4 border-b border-sand-100 last:border-0"
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-sand-100 border border-sand-200 flex-shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={selectedVariantImage(item.product, item.selectedVariant) || item.product.images[0]}
                            alt={item.product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between gap-2">
                            <p className="text-sm font-semibold text-driftwood-950 truncate">
                              {item.product.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.product.id, variantKey)}
                              className="text-driftwood-400 hover:text-terracotta-600"
                              aria-label="Remove"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-xs text-coastal-900 font-bold mt-0.5">
                            {formatZAR(selectedUnitPrice(item.product, item.selectedVariant))}
                          </p>
                          <div className="flex items-center justify-between mt-2">
                            <div className="flex items-center border border-sand-300 rounded-lg overflow-hidden bg-sand-50">
                              <button
                                type="button"
                                className="p-1.5 hover:bg-sand-200"
                                aria-label={`Decrease quantity of ${item.product.name}`}
                                onClick={() =>
                                  updateQuantity(item.product.id, item.quantity - 1, variantKey)
                                }
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2 text-xs font-semibold min-w-[28px] text-center">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                className="p-1.5 hover:bg-sand-200 disabled:opacity-40"
                                aria-label={`Increase quantity of ${item.product.name}`}
                                disabled={item.quantity >= maxStock}
                                onClick={() =>
                                  updateQuantity(item.product.id, item.quantity + 1, variantKey)
                                }
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="text-xs font-bold">
                              {formatZAR(selectedUnitPrice(item.product, item.selectedVariant) * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="bg-coastal-800 hover:bg-coastal-900 text-white font-semibold text-xs px-8 py-3.5 rounded-xl flex items-center gap-2 shadow-sm transition"
                  >
                    <span>Continue to details</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  goToStep(3);
                }}
                className="space-y-5"
              >
                <h2 className="font-serif text-xl font-bold text-driftwood-950 flex items-center gap-2">
                  <User className="w-5 h-5 text-coastal-700" />
                  <span>Customer details</span>
                </h2>
                <p className="text-xs text-driftwood-500">
                  You can check out as a guest. An account is optional.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-first-name" className="block text-xs font-semibold text-driftwood-700 mb-1">
                      First name *
                    </label>
                    <input
                      id="checkout-first-name"
                      type="text"
                      name="firstName"
                      required
                      value={formData.firstName}
                      onChange={handleInputChange}
                      className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-last-name" className="block text-xs font-semibold text-driftwood-700 mb-1">
                      Last name *
                    </label>
                    <input
                      id="checkout-last-name"
                      type="text"
                      name="lastName"
                      required
                      value={formData.lastName}
                      onChange={handleInputChange}
                      className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="checkout-email" className="block text-xs font-semibold text-driftwood-700 mb-1">
                      Email *
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-phone" className="block text-xs font-semibold text-driftwood-700 mb-1">
                      Phone *
                    </label>
                    <input
                      id="checkout-phone"
                      type="tel"
                      name="phone"
                      required
                      value={formData.phone}
                      onChange={handleInputChange}
                      className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="checkout-notes" className="block text-xs font-semibold text-driftwood-700 mb-1">
                    Order notes (optional)
                  </label>
                  <textarea
                    id="checkout-notes"
                    name="notes"
                    rows={2}
                    value={formData.notes}
                    onChange={handleInputChange}
                    className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                  />
                </div>
                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => goToStep(1)}
                    className="text-xs font-semibold text-driftwood-600"
                  >
                    ← Back to cart
                  </button>
                  <button
                    type="submit"
                    className="bg-coastal-800 hover:bg-coastal-900 text-white font-semibold text-xs px-8 py-3.5 rounded-xl flex items-center gap-2 shadow-sm transition"
                  >
                    <span>Continue to delivery</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {step === 3 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  goToStep(4);
                }}
                className="space-y-5"
              >
                <h2 className="font-serif text-xl font-bold text-driftwood-950 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-coastal-700" />
                  <span>Delivery or collection</span>
                </h2>

                <div className="space-y-3 text-xs">
                  {DELIVERY_OPTIONS.map((option) => (
                    <label
                      key={option.id}
                      className={cn(
                        'flex items-start justify-between p-4 rounded-2xl border cursor-pointer transition',
                        formData.shippingMethod === option.id
                          ? 'border-coastal-700 bg-coastal-50/40 shadow-sm'
                          : 'border-sand-200 hover:bg-sand-50'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          name="shippingMethod"
                          value={option.id}
                          checked={formData.shippingMethod === option.id}
                          onChange={handleInputChange}
                          className="mt-0.5 accent-coastal-700"
                        />
                        <div>
                          <p className="font-bold text-driftwood-950 text-sm">{option.label}</p>
                          <p className="text-driftwood-500 mt-0.5">{option.description}</p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'font-bold text-sm',
                          option.fee === 0 ? 'text-emerald-700' : 'text-driftwood-900'
                        )}
                      >
                        {option.fee === 0 ? 'FREE' : formatZAR(option.fee)}
                      </span>
                    </label>
                  ))}
                </div>

                {needsAddress && (
                  <div className="space-y-4 pt-2 border-t border-sand-100">
                    <h3 className="font-serif text-base font-bold text-driftwood-950 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-coastal-700" />
                      Delivery address
                    </h3>
                    <div>
                      <label htmlFor="checkout-address" className="block text-xs font-semibold text-driftwood-700 mb-1">
                        Street address *
                      </label>
                      <input
                        id="checkout-address"
                        type="text"
                        name="address"
                        required={needsAddress}
                        value={formData.address}
                        onChange={handleInputChange}
                        className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-driftwood-700 mb-1">
                          Suburb
                        </label>
                        <input
                          type="text"
                          name="suburb"
                          value={formData.suburb}
                          onChange={handleInputChange}
                          className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-driftwood-700 mb-1">
                          City / Town *
                        </label>
                        <input
                          type="text"
                          name="city"
                          required={needsAddress}
                          value={formData.city}
                          onChange={handleInputChange}
                          className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-postal" className="block text-xs font-semibold text-driftwood-700 mb-1">
                          Postal code *
                        </label>
                        <input
                          id="checkout-postal"
                          type="text"
                          name="postalCode"
                          required={needsAddress}
                          value={formData.postalCode}
                          onChange={handleInputChange}
                          className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-driftwood-700 mb-1">
                        Province *
                      </label>
                      <select
                        name="province"
                        value={formData.province}
                        onChange={handleInputChange}
                        className="w-full text-xs p-3 bg-sand-50 border border-sand-300 rounded-xl focus:border-coastal-700 focus:outline-none"
                      >
                        {SA_PROVINCES.map((prov) => (
                          <option key={prov} value={prov}>
                            {prov}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div className="pt-4 flex justify-between items-center">
                  <button
                    type="button"
                    onClick={() => goToStep(2)}
                    className="text-xs font-semibold text-driftwood-600"
                  >
                    ← Back to details
                  </button>
                  <button
                    type="submit"
                    className="bg-coastal-800 hover:bg-coastal-900 text-white font-semibold text-xs px-8 py-3.5 rounded-xl flex items-center gap-2 shadow-sm transition"
                  >
                    <span>Continue to payment</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {step === 4 && (
              <div className="space-y-6">
                <div className="flex items-center justify-between pb-2 border-b border-sand-100">
                  <h2 className="font-serif text-xl font-bold text-driftwood-950 flex items-center gap-2">
                    <CreditCard className="w-5 h-5 text-coastal-700" />
                    <span>Payment</span>
                  </h2>
                  <button
                    onClick={() => goToStep(3)}
                    className="text-xs text-coastal-700 underline font-semibold"
                  >
                    Change delivery
                  </button>
                </div>

                <div className="p-4 rounded-2xl border border-coastal-200 bg-coastal-50/40 text-xs space-y-2">
                  <p className="font-bold text-driftwood-950 text-sm flex items-center gap-2">
                    <Lock className="w-4 h-4" />
                    Secure payment
                  </p>
                  <p className="text-driftwood-600">
                    You will only be charged after a successful payment confirmation from our payment
                    provider. We never mark orders as paid from the browser alone.
                  </p>
                  {quoteLoading && (
                    <p className="text-coastal-800 font-semibold">Confirming prices &amp; stock…</p>
                  )}
                  {quoteError && (
                    <p className="text-terracotta-700 font-medium">{quoteError}</p>
                  )}
                  {serverQuote && !quoteError && (
                    <p className="text-emerald-700 font-semibold">
                      Server totals confirmed · {formatZAR(serverQuote.totalAmount)}
                    </p>
                  )}
                </div>

                {paymentMethods.length > 0 ? (
                  <div className="space-y-3">
                    <p className="text-xs font-bold text-driftwood-900 uppercase tracking-wide">
                      Choose payment method
                    </p>
                    <div className="space-y-2">
                      {paymentMethods.map((method) => {
                        const selected = paymentMethod === method.id;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => setPaymentMethod(method.id)}
                            className={cn(
                              'w-full text-left p-4 rounded-2xl border transition',
                              selected
                                ? 'border-coastal-700 bg-coastal-50/60 ring-1 ring-coastal-700'
                                : 'border-sand-200 bg-white hover:border-sand-300'
                            )}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-sm font-bold text-driftwood-950">{method.label}</p>
                                <p className="text-[11px] text-driftwood-500 mt-0.5">
                                  {method.description}
                                </p>
                                {method.badges?.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 mt-2">
                                    {method.badges.map((badge) => (
                                      <span
                                        key={badge}
                                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sand-100 text-driftwood-700"
                                      >
                                        {badge}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <span
                                className={cn(
                                  'mt-1 w-4 h-4 rounded-full border flex-shrink-0',
                                  selected
                                    ? 'border-coastal-800 bg-coastal-800'
                                    : 'border-sand-300 bg-white'
                                )}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                    No online payment method is configured yet. You can still place an order and we
                    will contact you to arrange payment, or message the showroom on WhatsApp.
                  </div>
                )}

                {checkoutError && (
                  <div className="p-3 rounded-xl bg-terracotta-50 border border-terracotta-200 text-terracotta-800 text-xs font-medium">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={
                    isProcessing ||
                    quoteLoading ||
                    Boolean(quoteError) ||
                    !serverQuote ||
                    (paymentMethods.length > 0 && !paymentMethod)
                  }
                  onClick={handleCompleteOrder}
                  className="w-full py-4 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-70 text-white font-bold text-sm rounded-2xl shadow-lift flex items-center justify-center gap-2 transition"
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Placing order…</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      <span>
                        {paymentMethod === 'SNAPSCAN'
                          ? `Show SnapScan QR · ${formatZAR(displayTotal)}`
                          : paymentMethod
                            ? `Pay with ${paymentMethods.find((m) => m.id === paymentMethod)?.label || paymentMethod} · ${formatZAR(displayTotal)}`
                            : `Place order · ${formatZAR(displayTotal)}`}
                      </span>
                    </>
                  )}
                </button>
                <p className="text-center text-[11px] text-driftwood-500">
                  By paying you agree to our{' '}
                  <Link href="/terms" className="underline">
                    terms of sale
                  </Link>
                  ,{' '}
                  <Link href="/returns" className="underline">
                    returns
                  </Link>
                  , and{' '}
                  <Link href="/privacy" className="underline">
                    privacy policy
                  </Link>
                  . Orders stay <strong>pending_payment</strong> until the provider confirms payment.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-sand-200 shadow-soft space-y-6">
              <div className="flex items-center justify-between pb-3 border-b border-sand-100">
                <h3 className="font-serif text-lg font-bold text-driftwood-950">
                  Order summary ({cart.reduce((s, i) => s + i.quantity, 0)})
                </h3>
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="text-xs text-coastal-700 hover:underline font-semibold"
                >
                  Edit items
                </button>
              </div>

              <div className="max-h-60 overflow-y-auto space-y-3 divide-y divide-sand-100">
                {cart.map((item, idx) => (
                  <div key={idx} className="pt-3 first:pt-0 flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-sand-100 border border-sand-200 flex-shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={selectedVariantImage(item.product, item.selectedVariant) || item.product.images[0]}
                        alt={item.product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-driftwood-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] text-driftwood-500">Qty: {item.quantity}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-coastal-900">
                        {formatZAR(selectedUnitPrice(item.product, item.selectedVariant) * item.quantity)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-sand-200 space-y-2 text-xs text-driftwood-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-driftwood-900">
                    {formatZAR(displaySubtotal)}
                  </span>
                </div>
                {displayDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Discount{activeCoupon ? ` (${activeCoupon})` : ''}</span>
                    <span>-{formatZAR(displayDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="font-semibold text-driftwood-900">
                    {displayShipping === 0 ? 'FREE' : formatZAR(displayShipping)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-driftwood-950 pt-3 border-t border-sand-200">
                  <span>Total (ZAR)</span>
                  <span className="text-coastal-950">{formatZAR(displayTotal)}</span>
                </div>
                {!serverQuote && step === 4 && (
                  <p className="text-[10px] text-driftwood-500">
                    Waiting for server confirmation of this total…
                  </p>
                )}
              </div>

              <div className="p-3 bg-sand-50 rounded-xl border border-sand-200 flex items-center gap-2 text-[11px] text-driftwood-600">
                <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                <span>Server-validated pricing · Stock reserved on order create</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
