import React from 'react';
import Link from 'next/link';

export default function LegalDocument({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-sand-50/60 py-12 sm:py-20">
      <article className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
        <header className="space-y-3">
          <p className="text-xs uppercase tracking-[0.25em] font-semibold text-sand-600">{kicker}</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-driftwood-950">{title}</h1>
          <p className="text-xs text-driftwood-500">
            Draft for the shop to approve before live card payments. This is not legal advice.
          </p>
        </header>
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-sand-200 shadow-soft text-sm text-driftwood-700 leading-relaxed space-y-4">
          {children}
        </div>
        <p className="text-xs text-driftwood-500">
          <Link href="/privacy" className="underline">
            Privacy
          </Link>
          {' · '}
          <Link href="/terms" className="underline">
            Terms
          </Link>
          {' · '}
          <Link href="/returns" className="underline">
            Returns
          </Link>
        </p>
      </article>
    </div>
  );
}
