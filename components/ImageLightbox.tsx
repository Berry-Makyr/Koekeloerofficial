'use client';

import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useBodyScrollLock } from '@/lib/use-body-scroll-lock';

export default function ImageLightbox({
  images,
  startIndex = 0,
  alt,
  onClose,
}: {
  images: string[];
  startIndex?: number;
  alt: string;
  onClose: () => void;
}) {
  const photos = images.map((url) => url.trim()).filter(Boolean);
  const [index, setIndex] = useState(() => Math.min(startIndex, Math.max(photos.length - 1, 0)));
  const current = photos[index];

  useBodyScrollLock(true);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (photos.length < 2) return;
      if (event.key === 'ArrowRight') setIndex((currentIndex) => (currentIndex + 1) % photos.length);
      if (event.key === 'ArrowLeft') {
        setIndex((currentIndex) => (currentIndex - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, photos.length]);

  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} photo`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 p-2 rounded-full bg-white/90 text-driftwood-900 shadow"
        aria-label="Close photo"
      >
        <X className="w-5 h-5" />
      </button>
      {photos.length > 1 && (
        <button
          type="button"
          onClick={() => setIndex((currentIndex) => (currentIndex - 1 + photos.length) % photos.length)}
          className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-driftwood-900 shadow"
          aria-label="Previous photo"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current} alt={alt} className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" />
      {photos.length > 1 && (
        <button
          type="button"
          onClick={() => setIndex((currentIndex) => (currentIndex + 1) % photos.length)}
          className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/90 text-driftwood-900 shadow"
          aria-label="Next photo"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
      {photos.length > 1 && (
        <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-xs font-semibold text-white">
          {index + 1} of {photos.length}
        </p>
      )}
    </div>
  );
}
