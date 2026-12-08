'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

type ReviewItem = {
  id: string;
  rating: number;
  title: string | null;
  body: string;
  createdAt: string;
  author: { firstName: string; lastNameInitial: string };
  isMine: boolean;
};

type ReviewsPayload = {
  averageRating: number;
  reviewCount: number;
  hasReviewed: boolean;
  isAuthenticated: boolean;
  reviews: ReviewItem[];
};

function StarRow({
  value,
  size = 'sm',
  interactive = false,
  onSelect,
}: {
  value: number;
  size?: 'sm' | 'md';
  interactive?: boolean;
  onSelect?: (n: number) => void;
}) {
  const iconClass = size === 'md' ? 'w-6 h-6' : 'w-3.5 h-3.5';
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= Math.round(value);
        const star = (
          <Star
            className={cn(
              iconClass,
              filled ? 'fill-amber-400 text-amber-400' : 'text-sand-300'
            )}
          />
        );
        if (!interactive) {
          return (
            <span key={n} aria-hidden>
              {star}
            </span>
          );
        }
        return (
          <button
            key={n}
            type="button"
            onClick={() => onSelect?.(n)}
            className="p-0.5 rounded hover:scale-110 transition"
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
          >
            {star}
          </button>
        );
      })}
    </div>
  );
}

function formatReviewDate(iso: string) {
  try {
    return new Intl.DateTimeFormat('en-ZA', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function ProductRatingSummary({
  averageRating,
  reviewCount,
  className,
}: {
  averageRating: number;
  reviewCount: number;
  className?: string;
}) {
  if (reviewCount <= 0) {
    return (
      <span className={cn('text-xs text-driftwood-400', className)}>
        No reviews yet
      </span>
    );
  }

  return (
    <div className={cn('flex items-center gap-1.5 text-amber-500', className)}>
      <StarRow value={averageRating} />
      <span className="font-bold text-driftwood-800">{averageRating.toFixed(1)}</span>
      <span className="text-driftwood-400">
        ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
      </span>
    </div>
  );
}

export default function ProductReviews({
  productId,
  productSlug,
  productName,
}: {
  productId: string;
  productSlug: string;
  productName: string;
}) {
  const [data, setData] = useState<ReviewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const loginHref = `/account/login?redirect=${encodeURIComponent(`/shop/${productSlug}`)}`;

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/reviews?productId=${encodeURIComponent(productId)}`,
        { credentials: 'include' }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load reviews');
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          productSlug,
          rating,
          title,
          body,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.code === 'AUTH_REQUIRED') {
          window.location.href = loginHref;
          return;
        }
        throw new Error(json.error || 'Could not submit review');
      }
      setSuccess('Thank you. Your review has been posted.');
      setTitle('');
      setBody('');
      setRating(5);
      await loadReviews();
    } catch (err: any) {
      setError(err.message || 'Could not submit review');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-10 pt-8 border-t border-sand-200 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-driftwood-950">
            Customer reviews
          </h2>
          <p className="text-xs text-driftwood-500 mt-1">
            Real feedback from signed-in members. One review per product.
          </p>
        </div>
        {!loading && data && (
          <ProductRatingSummary
            averageRating={data.averageRating}
            reviewCount={data.reviewCount}
          />
        )}
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-xs text-driftwood-500 py-6">
          <Loader2 className="w-4 h-4 animate-spin" />
          Loading reviews…
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-medium flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      {!loading && data && (
        <>
          {/* Write review */}
          <div className="bg-sand-50/80 border border-sand-200 rounded-2xl p-5 sm:p-6">
            {!data.isAuthenticated ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-driftwood-900">
                  Sign in to review {productName}
                </p>
                <p className="text-xs text-driftwood-600 leading-relaxed">
                  Reviews are limited to one per product and can only be left by members with a
                  Koekeloer account.
                </p>
                <Link
                  href={loginHref}
                  className="inline-flex mt-2 px-4 py-2.5 bg-coastal-900 hover:bg-coastal-800 text-white text-xs font-bold rounded-xl"
                >
                  Sign in to leave a review
                </Link>
              </div>
            ) : data.hasReviewed ? (
              <p className="text-xs text-driftwood-600">
                You have already reviewed this item. Thank you for your feedback.
              </p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-2">
                    Your rating
                  </label>
                  <StarRow value={rating} size="md" interactive onSelect={setRating} />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1.5">
                    Title (optional)
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={120}
                    placeholder="Sum up your experience"
                    className="w-full bg-white border border-sand-300 rounded-xl px-3.5 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1.5">
                    Your review
                  </label>
                  <textarea
                    required
                    rows={4}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    minLength={10}
                    maxLength={2000}
                    placeholder="What did you like? How’s the quality and finish?"
                    className="w-full bg-white border border-sand-300 rounded-xl px-3.5 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting || rating < 1}
                  className="px-5 py-2.5 bg-coastal-900 hover:bg-coastal-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl inline-flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {submitting ? 'Submitting…' : 'Post review'}
                </button>
              </form>
            )}
          </div>

          {/* List */}
          {data.reviews.length === 0 ? (
            <p className="text-xs text-driftwood-500 py-2">
              Be the first member to review this product.
            </p>
          ) : (
            <ul className="space-y-4">
              {data.reviews.map((review) => (
                <li
                  key={review.id}
                  className="bg-white border border-sand-200 rounded-2xl p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <StarRow value={review.rating} />
                      <span className="text-xs font-semibold text-driftwood-900">
                        {review.author.firstName}
                        {review.author.lastNameInitial
                          ? ` ${review.author.lastNameInitial}.`
                          : ''}
                      </span>
                      {review.isMine && (
                        <span className="text-[10px] font-bold uppercase tracking-wider text-coastal-800 bg-coastal-50 px-2 py-0.5 rounded-md">
                          You
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-driftwood-400">
                      {formatReviewDate(review.createdAt)}
                    </span>
                  </div>
                  {review.title && (
                    <h3 className="text-sm font-semibold text-driftwood-950 mb-1">
                      {review.title}
                    </h3>
                  )}
                  <p className="text-xs sm:text-sm text-driftwood-600 leading-relaxed whitespace-pre-wrap">
                    {review.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
