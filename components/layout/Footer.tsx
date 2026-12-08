'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  MapPin,
  Phone,
  Mail,
  Send,
  CheckCircle2,
} from 'lucide-react';
import { FacebookIcon, InstagramIcon } from '@/components/common/SocialIcons';
import { useShop } from '@/context/ShopContext';
import { formatStoreAddress, whatsappLink } from '@/lib/store-info';
import { usePublicSettings } from '@/lib/use-store-locations';

const FOOTER_TEXT = 'var(--theme-footer-text, #F4FAFB)';
const FOOTER_MUTED = 'var(--theme-footer-muted, #C5D7DD)';

export default function Footer() {
  const { categories, products, siteContent } = useShop();
  const stockedCategories = categories.filter((category) =>
    products.some((product) => product.categorySlug === category.slug)
  );
  const { stores, social, contact } = usePublicSettings();
  const [email, setEmail] = useState('');
  const [subscribeNote, setSubscribeNote] = useState<string | null>(null);
  const [paymentBadges, setPaymentBadges] = useState<string[]>(['Secure checkout']);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/payments/methods', { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!cancelled && Array.isArray(data.trustBadges) && data.trustBadges.length) {
          setPaymentBadges(data.trustBadges);
        }
      } catch {
        // keep fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    // Newsletter backend not wired yet — open mailto instead of fake success
    const subject = encodeURIComponent('Koekeloer newsletter signup');
    const body = encodeURIComponent(`Please add me to the newsletter list.\n\nEmail: ${email.trim()}`);
    const contactEmail = contact.email || stores[0]?.email || 'info@koekeloer.co.za';
    window.location.href = `mailto:${contactEmail}?subject=${subject}&body=${body}`;
    setSubscribeNote('Opening your email app to finish signup…');
    setTimeout(() => setSubscribeNote(null), 5000);
  };

  const linkClass =
    'transition-opacity hover:opacity-100 opacity-90 underline-offset-2 hover:underline';

  return (
    <footer
      className="relative overflow-hidden border-t border-white/10"
      style={{
        backgroundColor: 'var(--theme-footer-bg, #153542)',
        color: FOOTER_TEXT,
        paddingTop: 'var(--footer-spacing, 64px)',
        paddingBottom: 'calc(var(--footer-spacing, 64px) * 0.75)',
      }}
    >
      <div className="theme-container pb-8 border-b border-white/15 relative z-[1]">
        <p className="text-xs text-center leading-relaxed" style={{ color: FOOTER_MUTED }}>
          Nationwide courier · Visit Gansbaai or Struisbaai · WhatsApp the shop
        </p>
      </div>

      {/* Main columns */}
      <div className="theme-container pt-12 pb-8 relative z-[1]">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/koekeloer-logo.png"
                alt="Koekeloer"
                className="brand-logo-footer"
              />
              <span
                className="block text-[10px] tracking-[0.18em] uppercase font-medium leading-relaxed"
                style={{ color: FOOTER_MUTED }}
              >
                Gansbaai
                <br />
                & Struisbaai
              </span>
            </Link>
            <p className="text-xs leading-relaxed max-w-sm" style={{ color: FOOTER_MUTED }}>
              {siteContent.footerBio ||
                'A unique lifestyle store that takes you on a voyage of discovery through artisanal gifts, coastal décor, handcrafted solid wood furniture, statement mirrors, carved leather bags, and kitchenware. Visit our store at Shop 2, Great White Junction in Gansbaai, Western Cape.'}
            </p>

            <div className="pt-2">
              <p
                className="text-xs font-semibold uppercase tracking-wider mb-2"
                style={{ color: FOOTER_TEXT }}
              >
                Join the Koekeloer Club
              </p>
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2 max-w-sm">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  required
                  className="text-xs px-3.5 py-2.5 rounded-lg flex-1 min-w-0 w-full border border-white/20 focus:outline-none focus:border-white/50"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    color: FOOTER_TEXT,
                  }}
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-lg text-xs font-semibold transition flex items-center justify-center gap-1.5 flex-shrink-0"
                  style={{
                    backgroundColor: 'var(--theme-primary, #1F5A6E)',
                    color: 'var(--theme-button-text, #FFFFFF)',
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Join</span>
                </button>
              </form>
              {subscribeNote && (
                <p className="text-xs mt-2 flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{subscribeNote}</span>
                </p>
              )}
            </div>

            <div className="flex items-center gap-3 pt-2">
              {social.facebook ? (
                <a
                  href={social.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 transition hover:bg-white/10"
                  style={{ color: FOOTER_TEXT, backgroundColor: 'rgba(255,255,255,0.06)' }}
                  aria-label="Koekeloer Facebook"
                >
                  <FacebookIcon className="w-4 h-4" />
                </a>
              ) : null}
              {social.instagram ? (
                <a
                  href={social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-8 h-8 rounded-full flex items-center justify-center border border-white/15 transition hover:bg-white/10"
                  style={{ color: FOOTER_TEXT, backgroundColor: 'rgba(255,255,255,0.06)' }}
                  aria-label="Koekeloer Instagram"
                >
                  <InstagramIcon className="w-4 h-4" />
                </a>
              ) : null}
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="font-serif font-semibold text-sm tracking-wide" style={{ color: FOOTER_TEXT }}>
              Shop
            </h4>
            <ul className="space-y-2 text-xs" style={{ color: FOOTER_MUTED }}>
              {stockedCategories.map((c) => (
                <li key={c.id}>
                  <Link href={`/shop?category=${c.slug}`} className={linkClass} style={{ color: FOOTER_MUTED }}>
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-serif font-semibold text-sm tracking-wide" style={{ color: FOOTER_TEXT }}>
              Store & Service
            </h4>
            <ul className="space-y-2 text-xs">
              {[
                { href: '/stores', label: 'Store Locations & Hours' },
                { href: '/about', label: 'About Nelia & Koekeloer Story' },
                { href: '/contact', label: 'Contact & Inquiries' },
                { href: '/shop?filter=new', label: 'Fresh Arrivals' },
                { href: '/account', label: 'My Account & Orders' },
                { href: '/privacy', label: 'Privacy policy' },
                { href: '/terms', label: 'Terms of sale' },
                { href: '/returns', label: 'Returns' },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className={linkClass} style={{ color: FOOTER_MUTED }}>
                    {item.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={whatsappLink(contact.whatsapp, 'Hi Koekeloer Team! I need in-store help.') || 'https://wa.me/27787030250'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 transition hover:opacity-90"
                  style={{ color: '#6EE7B7' }}
                >
                  <Phone className="w-3 h-3" />
                  <span>WhatsApp In-Store Help</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-serif font-semibold text-sm tracking-wide" style={{ color: FOOTER_TEXT }}>
              Our Stores
            </h4>
            <div className="space-y-4 text-xs" style={{ color: FOOTER_MUTED }}>
              {stores.map((store) => (
                <div key={store.id}>
                  <p className="font-semibold mb-1" style={{ color: FOOTER_TEXT }}>
                    {store.town}
                  </p>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: FOOTER_MUTED }} />
                    <span>{formatStoreAddress(store)}</span>
                  </div>
                  <p className="ml-6 mt-1">{store.phone}</p>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1 border-t border-white/15">
                <Mail className="w-4 h-4 flex-shrink-0" style={{ color: FOOTER_MUTED }} />
                <span>{stores[0]?.email || 'info@koekeloer.co.za'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="theme-container pt-8 border-t border-white/15 relative z-[1]">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
          <div style={{ color: FOOTER_MUTED }}>
            <p style={{ color: FOOTER_TEXT }}>
              © {new Date().getFullYear()} Koekeloer Geskenkwinkel & Décor. All rights reserved.
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: FOOTER_MUTED }}>
              {stores[0] ? `${formatStoreAddress(stores[0])}` : 'Shop 2, Great White Junction, Main Road, Gansbaai'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] mr-1" style={{ color: FOOTER_MUTED }}>
              Secure SA Payments:
            </span>
            {[...paymentBadges, 'Courier Guy'].map((label) => (
              <span
                key={label}
                className="px-2 py-1 rounded border border-white/15 text-[10px] font-semibold"
                style={{
                  backgroundColor: 'rgba(255,255,255,0.08)',
                  color: FOOTER_TEXT,
                }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
