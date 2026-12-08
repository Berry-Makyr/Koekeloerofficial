'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, CheckCircle2, Clock, ShoppingBag } from 'lucide-react';
import confetti from 'canvas-confetti';

type ReturnStatus = 'checking' | 'paid' | 'pending' | 'failed' | 'unknown';

function ReturnContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('order') || '';
  const statusToken = searchParams.get('st') || '';
  const [status, setStatus] = useState<ReturnStatus>('checking');

  useEffect(() => {
    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 8;

    async function check() {
      if (!orderNumber || !statusToken) {
        if (!cancelled) setStatus('unknown');
        return 'stop' as const;
      }
      try {
        const res = await fetch(
          `/api/orders/status?order=${encodeURIComponent(orderNumber)}&st=${encodeURIComponent(statusToken)}`,
          { cache: 'no-store' }
        );
        if (!res.ok) {
          if (!cancelled) setStatus('unknown');
          return 'stop' as const;
        }
        const data = await res.json();
        if (cancelled) return 'stop' as const;
        if (data.paymentStatus === 'PAID') {
          setStatus('paid');
          try {
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 },
              colors: ['#3C819F', '#B0886C', '#D55C3E'],
            });
          } catch {
            /* ignore */
          }
          return 'stop' as const;
        }
        if (data.paymentStatus === 'FAILED' || data.lifecycleStatus === 'cancelled' || data.lifecycleStatus === 'payment_failed') {
          setStatus('failed');
          return 'stop' as const;
        }
        setStatus('pending');
        return 'continue' as const;
      } catch {
        if (!cancelled) setStatus('unknown');
        return 'stop' as const;
      }
    }

    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > maxAttempts) {
        window.clearInterval(timer);
        setStatus((current) => (current === 'checking' || current === 'pending' ? 'pending' : current));
        return;
      }
      void check().then((next) => {
        if (next === 'stop') window.clearInterval(timer);
      });
    }, 4000);

    void check().then((next) => {
      if (next === 'stop') window.clearInterval(timer);
    });

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [orderNumber, statusToken]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-sand-50 px-4 py-16">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-sand-200 shadow-lift p-8 sm:p-10 text-center space-y-5">
        <div
          className={`w-16 h-16 rounded-full mx-auto flex items-center justify-center ${
            status === 'paid'
              ? 'bg-emerald-100 text-emerald-600'
              : status === 'failed' || status === 'unknown'
                ? 'bg-terracotta-50 text-terracotta-700'
                : 'bg-amber-100 text-amber-700'
          }`}
        >
          {status === 'paid' ? (
            <CheckCircle2 className="w-8 h-8" />
          ) : status === 'failed' || status === 'unknown' ? (
            <AlertCircle className="w-8 h-8" />
          ) : (
            <Clock className="w-8 h-8" />
          )}
        </div>

        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-driftwood-950">
          {status === 'paid'
            ? 'Payment received'
            : status === 'failed'
              ? 'Payment was not completed'
              : status === 'unknown'
                ? 'We could not confirm this payment'
                : status === 'checking'
                  ? 'Checking payment status'
                  : 'Payment not confirmed yet'}
        </h1>

        {orderNumber && (
          <p className="text-xs font-mono text-driftwood-600 bg-sand-50 border border-sand-200 rounded-xl px-3 py-2 inline-block">
            Order {orderNumber}
          </p>
        )}

        <p className="text-sm text-driftwood-600 leading-relaxed">
          {status === 'paid'
            ? 'The payment provider confirmed this order. We’ll email you with fulfilment updates shortly.'
            : status === 'failed'
              ? 'This payment was cancelled or declined. You have not been charged for a completed order. You can return to the shop and try again.'
              : status === 'unknown'
                ? 'This return link is missing or no longer valid. If you already paid, check your email or your account for the order. This page does not mark an order as paid.'
                : 'We are waiting for the payment provider to confirm the result. This page does not mark an order as paid by itself.'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/shop"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-coastal-900 text-white text-xs font-semibold rounded-xl"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Continue shopping
          </Link>
          <Link
            href="/account"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-sand-100 text-driftwood-800 text-xs font-semibold rounded-xl border border-sand-300"
          >
            My account
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutReturnPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-sm text-driftwood-500">
          Loading payment status…
        </div>
      }
    >
      <ReturnContent />
    </Suspense>
  );
}
