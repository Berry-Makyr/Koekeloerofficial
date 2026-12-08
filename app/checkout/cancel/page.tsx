'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { XCircle } from 'lucide-react';

function CancelContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('order');
  const statusToken = searchParams.get('st');
  const [releaseNote, setReleaseNote] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber || !statusToken) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/orders/cancel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: orderNumber, st: statusToken }),
        });
        if (!cancelled && res.ok) {
          setReleaseNote('Reserved stock for this order has been released.');
        }
      } catch {
        // best-effort — cron will expire stale PENDING orders
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orderNumber, statusToken]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-sand-50 px-4 py-16">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-sand-200 shadow-lift p-8 sm:p-10 text-center space-y-5">
        <div className="w-16 h-16 rounded-full mx-auto flex items-center justify-center bg-terracotta-50 text-terracotta-700">
          <XCircle className="w-8 h-8" />
        </div>
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-driftwood-950">
          Payment cancelled
        </h1>
        {orderNumber && (
          <p className="text-xs font-mono text-driftwood-600">Order {orderNumber}</p>
        )}
        <p className="text-sm text-driftwood-600 leading-relaxed">
          No payment was taken. Your cart items are still available. You can try again whenever
          you&apos;re ready.
        </p>
        {releaseNote && (
          <p className="text-xs text-coastal-800">{releaseNote}</p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/checkout"
            className="inline-flex px-5 py-2.5 bg-coastal-900 text-white text-xs font-semibold rounded-xl"
          >
            Return to checkout
          </Link>
          <Link
            href="/shop"
            className="inline-flex px-5 py-2.5 bg-sand-100 text-driftwood-800 text-xs font-semibold rounded-xl border border-sand-300"
          >
            Keep shopping
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutCancelPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[50vh] flex items-center justify-center text-sm text-driftwood-500">
          Loading…
        </div>
      }
    >
      <CancelContent />
    </Suspense>
  );
}
