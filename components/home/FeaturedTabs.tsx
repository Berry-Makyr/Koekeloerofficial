'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import ProductCard from '@/components/product/ProductCard';

export default function FeaturedTabs() {
  const { products, isHydrated } = useShop();
  const featured = [...products]
    .sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured))
    .slice(0, 8);

  return (
    <section className="py-12 sm:py-16 bg-white border-y border-sand-200 w-full overflow-hidden">
      <div className="theme-container min-w-0">
        <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8">
          <h2 className="heading-section font-serif text-2xl sm:text-3xl text-driftwood-950 leading-tight">
            Featured
          </h2>
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-coastal-800 hover:text-coastal-950 flex-shrink-0"
          >
            Shop all
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {!isHydrated && products.length === 0 ? (
          <p className="text-sm text-driftwood-500">Loading products…</p>
        ) : featured.length === 0 ? (
          <p className="text-sm text-driftwood-600">
            The catalogue is being updated. Visit the shop or our Gansbaai showroom.
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
