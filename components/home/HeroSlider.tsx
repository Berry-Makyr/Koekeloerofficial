'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Sparkles, ArrowRight } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { sanitizeHref, sanitizeMediaUrl } from '@/lib/safe-url';

export default function HeroSlider() {
  const { siteContent } = useShop();
  const slides = siteContent.heroSlides || [];
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const prevSlide = () => {
    if (slides.length === 0) return;
    setCurrentSlide((prev) => (prev === 0 ? slides.length - 1 : prev - 1));
  };

  const nextSlide = () => {
    if (slides.length === 0) return;
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  if (slides.length === 0) return null;

  return (
    <section className="relative w-full h-[440px] sm:h-[520px] lg:h-[640px] overflow-hidden bg-driftwood-900">
      {/* Slides */}
      {slides.map((slide, index) => {
        const isActive = index === currentSlide;
        const safeImage = sanitizeMediaUrl(slide.image, '');
        const primaryCta = sanitizeHref(slide.ctaLink || '/shop', '/shop');
        const secondaryCta = sanitizeHref(slide.secondaryLink || '/stores', '/stores');
        return (
          <div
            key={slide.id || index}
            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
              isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
            aria-hidden={!isActive}
          >
            {safeImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={safeImage}
                alt=""
                className={`hero-photo ${slide.id === 1 ? '' : 'hero-photo-side'}`}
              />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-r from-[#102830]/95 via-[#102830]/78 to-[#102830]/48 sm:via-[#102830]/62 sm:to-[#102830]/12" />

            {/* Content Box */}
            <div className="relative h-full theme-container flex items-center">
              <div className="w-full max-w-xl sm:max-w-2xl text-white space-y-4 sm:space-y-6 pt-4 sm:pt-8 px-10 sm:px-12 lg:px-0">
                
                {/* Tag */}
                {slide.tag && (
                  <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-white/10 backdrop-blur-md border border-white/25 text-sand-100 px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-semibold tracking-wider uppercase shadow-lift">
                    <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sand-200 flex-shrink-0" />
                    <span className="truncate">{slide.tag}</span>
                  </div>
                )}

                {/* Headline */}
                <h1 className="heading-on-photo font-serif text-[2rem] sm:text-[2.75rem] lg:text-[3.35rem] leading-[1.08] break-words max-w-2xl">
                  {slide.title}
                </h1>

                {/* Subtitle */}
                {slide.subtitle && (
                  <p className="text-sm sm:text-base text-sand-100/95 leading-relaxed font-normal max-w-full sm:max-w-xl">
                    {slide.subtitle}
                  </p>
                )}

                {slide.description && (
                  <p className="text-xs sm:text-sm lg:text-base text-white/80 leading-relaxed max-w-xl">
                    {slide.description}
                  </p>
                )}

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-4 pt-1 sm:pt-2">
                  {slide.ctaText && (
                    <Link
                      href={primaryCta}
                      className="theme-btn-primary shadow-lift gap-2"
                    >
                      <span className="truncate">{slide.ctaText}</span>
                      <ArrowRight className="w-4 h-4 flex-shrink-0" />
                    </Link>
                  )}

                  {slide.secondaryText && (
                    <Link
                      href={secondaryCta}
                      className="bg-white/10 hover:bg-white/20 backdrop-blur-md text-white border border-white/25 font-medium text-xs sm:text-sm transition duration-200 text-center inline-flex items-center justify-center"
                      style={{
                        minHeight: 'var(--btn-height)',
                        paddingLeft: 'var(--btn-pad-x)',
                        paddingRight: 'var(--btn-pad-x)',
                        borderRadius: 'var(--radius-button)',
                      }}
                    >
                      {slide.secondaryText}
                    </Link>
                  )}
                </div>

              </div>
            </div>
          </div>
        );
      })}

      {/* Navigation Arrows */}
      {slides.length > 1 && (
        <>
          <button
            onClick={prevSlide}
            className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md border border-white/30 flex items-center justify-center transition"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
          <button
            onClick={nextSlide}
            className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/20 hover:bg-white/40 text-white backdrop-blur-md border border-white/30 flex items-center justify-center transition"
            aria-label="Next slide"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>

          {/* Slide Dots Indicator */}
          <div className="absolute bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 sm:gap-2.5">
            {slides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                className={`h-1.5 sm:h-2 rounded-full transition-all duration-300 ${
                  idx === currentSlide ? 'w-6 sm:w-8 bg-sand-100' : 'w-1.5 sm:w-2 bg-white/50 hover:bg-white/80'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
