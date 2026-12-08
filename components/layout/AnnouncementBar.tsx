'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { MapPin, Truck, X, Tag } from 'lucide-react';
import { useShop } from '@/context/ShopContext';

export default function AnnouncementBar() {
  const [isVisible, setIsVisible] = useState(true);
  const { siteContent, themeConfig } = useShop();

  const announcement = siteContent.announcement;

  if (!isVisible || !announcement || !themeConfig.header.showAnnouncement) return null;

  const hasCoupon = Boolean(announcement.couponCode);

  return (
    <aside aria-label="Announcement" className="theme-announcement text-[11px] sm:text-xs py-2 px-3 sm:px-4 border-b border-black/10 transition-all w-full overflow-hidden shadow-sm">
      <div className="theme-container flex items-center justify-between gap-2 text-center sm:text-left">
        <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-4 min-w-0 flex-1 opacity-95">
          <div className="flex items-center gap-1.5 min-w-0 justify-center sm:justify-start">
            <Truck className="w-3.5 h-3.5 flex-shrink-0 opacity-80" />
            <span className="truncate">
              {announcement.message || 'Nationwide courier available'}
            </span>
          </div>
          {hasCoupon && (
            <>
              <span className="hidden md:inline text-coastal-600">•</span>
              <div className="hidden md:flex items-center gap-1.5 text-sand-100">
                <Tag className="w-3.5 h-3.5 text-sand-300" />
                <span>
                  {announcement.couponPrompt ? `${announcement.couponPrompt} ` : ''}
                  <strong className="font-mono tracking-wide">{announcement.couponCode}</strong>
                </span>
              </div>
            </>
          )}
          <span className="hidden md:inline text-coastal-600">•</span>
          <Link href="/stores" className="hidden md:flex items-center gap-1 hover:text-white transition">
            <MapPin className="w-3.5 h-3.5 text-sand-300" />
            <span>Showrooms in Gansbaai & Struisbaai</span>
          </Link>
        </div>

        <button
          onClick={() => setIsVisible(false)}
          className="text-sand-400 hover:text-white p-0.5 rounded transition flex-shrink-0"
          aria-label="Dismiss banner"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
