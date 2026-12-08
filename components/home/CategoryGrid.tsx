'use client';

import React from 'react';
import Link from 'next/link';
import { useShop } from '@/context/ShopContext';

export default function CategoryGrid() {
  const { categories, products } = useShop();

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-sand-50/70 border-b border-sand-200 w-full overflow-hidden">
      <div className="theme-container">
        
        {/* Section Header */}
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <h2 className="heading-section font-serif text-2xl sm:text-3xl text-driftwood-950 leading-tight">
            Collections
          </h2>
          <p className="text-sm text-driftwood-600 leading-relaxed px-2 mt-3">
            Furniture, textiles, nauticals, paintings, mirrors, lamps, and décor.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.map((category) => {
            const count = products.filter((p) => p.categorySlug === category.slug).length;
            if (count === 0) return null;
            return (
            <Link
              key={category.id}
              href={`/shop?category=${category.slug}`}
              className="group bg-white rounded-2xl overflow-hidden border border-sand-200 flex flex-col"
            >
              <div className="relative h-32 sm:h-44 bg-sand-100/50 overflow-hidden flex items-center justify-center p-3 border-b border-sand-100">
                {category.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.image}
                    alt={category.name}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-driftwood-400 font-medium px-4 text-center">
                    No category image yet
                  </span>
                )}
              </div>

              <div className="p-3 sm:p-4 bg-white">
                <h3 className="font-serif text-base text-driftwood-950 group-hover:text-coastal-700 leading-snug">
                  {category.name}
                </h3>
                <p className="text-xs text-driftwood-500 mt-1">
                  {count} {count === 1 ? 'product' : 'products'}
                </p>
              </div>
            </Link>
            );
          })}
        </div>

      </div>
    </section>
  );
}
