'use client';

import React from 'react';
import { FacebookIcon, InstagramIcon } from '@/components/common/SocialIcons';
import { Heart } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { sanitizeHref, sanitizeMediaUrl } from '@/lib/safe-url';
import { usePublicSettings } from '@/lib/use-store-locations';

export default function InstagramLookbook() {
  const { siteContent } = useShop();
  const { social } = usePublicSettings();
  const items = siteContent.lookbookItems || [];
  const fallbackLink = social.facebook || 'https://www.facebook.com/koekeloer.winkel/photos';

  return (
    <section className="py-12 sm:py-16 bg-[linear-gradient(180deg,var(--theme-bg)_0%,rgba(240,246,248,0.65)_100%)]">
      <div className="theme-container">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-xs uppercase tracking-[0.24em] font-semibold text-coastal-700">
            Social Lookbook & Inspiration
          </span>
          <h2 className="heading-support font-serif text-xl sm:text-2xl text-driftwood-950 mt-1">
            {siteContent.lookbookTitle || 'Follow @koekeloer.winkel'}
          </h2>
          <p className="text-xs sm:text-sm text-driftwood-600 mt-2">
            {siteContent.lookbookSubtitle || 'Join thousands of home decorators and fashion lovers across the Overberg and South Africa.'}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-3 mt-5 px-2">
            {social.facebook ? (
              <a
                href={social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-sm transition w-full sm:w-auto"
              >
                <FacebookIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Follow on Facebook</span>
              </a>
            ) : null}
            {social.instagram ? (
              <a
                href={social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-[#2b5876] via-[#4e89a5] to-[#9bd1e5] text-white text-xs font-semibold px-4 py-2 rounded-full shadow-sm transition w-full sm:w-auto"
              >
                <InstagramIcon className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Follow on Instagram</span>
              </a>
            ) : null}
          </div>
        </div>

        {/* 6-Grid Lookbook */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {items.map((item, idx) => (
            <a
              key={item.id || idx}
              href={sanitizeHref(item.link || fallbackLink, fallbackLink)}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative aspect-square rounded-[1.4rem] overflow-hidden bg-sand-200 shadow-soft block border border-white/70"
            >
              {/* Image */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={sanitizeMediaUrl(item.image, '/fb-images/606030198_24884683841210437_5271712182053158002_n.jpg') || item.image}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-110 transition duration-500 ease-out"
              />

              {/* Hover Overlay */}
              <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,28,36,0.1),rgba(12,28,36,0.84))] opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col items-center justify-end p-4 text-center text-white">
                <Heart className="w-6 h-6 text-terracotta-400 fill-terracotta-400 mb-2 transform scale-75 group-hover:scale-100 transition-transform" />
                <p className="text-[11px] font-semibold line-clamp-2">{item.title}</p>
                <span className="text-[10px] text-sand-300 mt-1">{item.tag}</span>
              </div>
            </a>
          ))}
        </div>

      </div>
    </section>
  );
}
