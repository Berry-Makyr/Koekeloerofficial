'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, ArrowRight } from 'lucide-react';
import { useShop } from '@/context/ShopContext';

export default function BrandStorySection() {
  const { siteContent } = useShop();
  const story = siteContent.brandStory;

  if (!story) return null;

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-[linear-gradient(180deg,var(--theme-bg)_0%,rgba(223,240,245,0.45)_55%,var(--theme-bg)_100%)] overflow-hidden">
      <div className="theme-container">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center">
          
          {/* Left: Image Collage */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 relative overflow-hidden">
            <div className="absolute inset-x-6 top-6 h-24 bg-coastal-100/50 blur-3xl rounded-full pointer-events-none" />
            <div className="space-y-4">
              <div className="rounded-2xl overflow-hidden shadow-soft aspect-[4/5] bg-sand-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.images?.showroom || '/fb-images/606030198_24884683841210437_5271712182053158002_n.jpg'}
                  alt="Koekeloer Gansbaai Gift Shop Showroom"
                  className="w-full h-full object-cover hover:scale-105 transition duration-500"
                />
              </div>
              <div className="rounded-2xl overflow-hidden shadow-soft aspect-square bg-sand-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.images?.art || '/fb-images/618282172_25073502085661944_8993232252802069912_n.jpg'}
                  alt="Coastal Canvas Artwork at Koekeloer"
                  className="w-full h-full object-cover hover:scale-105 transition duration-500"
                />
              </div>
            </div>

            <div className="space-y-4 pt-8">
              <div className="rounded-2xl overflow-hidden shadow-soft aspect-square bg-sand-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.images?.furniture || '/fb-images/615833673_25039360082409478_6904760111975843436_n.jpg'}
                  alt="Handcrafted Solid Wood Furniture at Koekeloer"
                  className="w-full h-full object-cover hover:scale-105 transition duration-500"
                />
              </div>
              <div className="rounded-2xl overflow-hidden shadow-soft aspect-[4/5] bg-sand-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.images?.boutique || story.images?.art}
                  alt="Statement Mirrors & Wall Art at Koekeloer"
                  className="w-full h-full object-cover hover:scale-105 transition duration-500"
                />
              </div>
            </div>

            {/* Experience badge */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[linear-gradient(180deg,var(--theme-primary),var(--theme-heading))] text-sand-100 p-3 sm:p-5 rounded-xl sm:rounded-2xl shadow-xl text-center border-2 sm:border-4 border-white/80 w-[120px] sm:w-auto">
              <span className="block font-serif text-xl sm:text-3xl font-bold text-white">{story.yearsBadge || '40+'}</span>
              <span className="block text-[9px] sm:text-[11px] uppercase tracking-wider font-semibold text-sand-300 leading-tight">
                {story.yearsText || 'Years of Retail Heritage'}
              </span>
            </div>
          </div>

          {/* Right: Story Content */}
          <div className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/koekeloer-logo.png" alt="" className="brand-logo-mark" />
                <span className="text-xs uppercase tracking-[0.24em] font-semibold text-coastal-700">
                  {story.tag || 'Our Story • Since 2012'}
                </span>
              </div>
              <h2 className="heading-section font-serif text-[1.65rem] sm:text-[1.85rem] lg:text-[2.05rem] text-driftwood-950 leading-tight">
                {story.title || 'A Journey of Coastal Discovery in the Overberg'}
              </h2>
            </div>

            <p className="text-sm sm:text-base text-driftwood-700 leading-relaxed">
              {story.paragraph1}
            </p>

            <p className="text-sm sm:text-base text-driftwood-700 leading-relaxed">
              {story.paragraph2}
            </p>

            {/* Feature Points */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {story.features?.map((feat, idx) => (
                <div key={idx} className="flex items-start gap-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)]/80 p-4 shadow-soft">
                  <CheckCircle2 className="w-5 h-5 text-coastal-700 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-semibold text-xs sm:text-sm text-driftwood-950">{feat.title}</h4>
                    <p className="text-xs text-driftwood-600 mt-0.5">{feat.description}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <Link
                href="/about"
                className="bg-coastal-800 hover:bg-coastal-900 text-white font-semibold text-xs sm:text-sm px-6 py-3.5 rounded-xl shadow-sm flex items-center gap-2 transition"
              >
                <span>{story.ctaText || 'Read Our Full Story'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/stores"
                className="bg-white/90 hover:bg-white text-driftwood-900 font-semibold text-xs sm:text-sm px-6 py-3.5 rounded-xl border border-sand-300 transition shadow-soft"
              >
                <span>{story.secondaryCtaText || 'Visit Our Store'}</span>
              </Link>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
}
