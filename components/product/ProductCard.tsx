'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { 
  ShoppingBag, 
  Heart, 
  Check, 
} from 'lucide-react';
import { Product } from '@/types';
import { useShop } from '@/context/ShopContext';
import { formatZAR, cn } from '@/lib/utils';
import { normalizeProductImages, productHoverImage } from '@/lib/product-images';
import { priceStartsFrom } from '@/lib/variant-price';

interface ProductCardProps {
  product: Product;
  priority?: boolean;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { setQuickViewProduct, addToCart, isInWishlist, toggleWishlist, themeConfig } =
    useShop();
  const [isHovered, setIsHovered] = useState(false);
  const [added, setAdded] = useState(false);

  const isFavorite = isInWishlist(product.id);
  const images = normalizeProductImages(product.images);
  const primaryImage = images[0] || product.images?.[0] || '';
  const hoverImage = productHoverImage(images);
  const onSale =
    typeof product.originalPrice === 'number' &&
    product.originalPrice > product.price;
  const extraBadge = product.badges?.[0];

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    // If product has size variants, open quick view so they choose size
    if (product.variants && product.variants.length > 0) {
      setQuickViewProduct(product);
      return;
    }

    addToCart(product, 1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  const handleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  return (
    <div 
      className={cn(
        'group relative flex flex-col overflow-hidden border transition-all duration-300 theme-card',
        themeConfig.productCard.hoverLift && 'hover:-translate-y-0.5',
        !themeConfig.productCard.shadow && 'shadow-none'
      )}
      style={{ borderRadius: 'var(--radius-card)' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Image & Badges Container */}
      <div
        className="relative w-full overflow-hidden theme-product-media"
        style={{ borderRadius: 0 }}
      >
        
        {/* Main Product Image with hover transition */}
        <Link href={`/shop/${encodeURIComponent(product.slug)}`} className="block w-full h-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={primaryImage}
            alt={product.name}
            className={cn(
              "theme-product-photo transition-opacity duration-700 ease-out",
              isHovered && hoverImage ? "opacity-0" : "opacity-100"
            )}
          />
          {hoverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={hoverImage}
              alt={`${product.name} alternate view`}
              className={cn(
                "theme-product-photo absolute inset-0 transition-opacity duration-700 ease-out",
                isHovered ? "opacity-100" : "opacity-0"
              )}
            />
          )}
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10 pointer-events-none">
          {onSale && <span className="theme-sale-badge">Sale</span>}
          {extraBadge && (
            <span
              className={cn(
                "px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm",
                extraBadge === 'Handmade' ? 'bg-coastal-900 text-sand-100' :
                extraBadge === 'New' ? 'bg-sage-700 text-white' :
                extraBadge === 'Best Seller' ? 'bg-amber-600 text-white' : 'bg-driftwood-800 text-white'
              )}
              style={{ borderRadius: 'var(--radius-badge)' }}
            >
              {extraBadge}
            </span>
          )}
        </div>

        <button
          onClick={handleWishlist}
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-white/90 hover:bg-white text-driftwood-700 shadow-sm"
          aria-label={isFavorite ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Heart className={cn("w-4 h-4", isFavorite && "fill-terracotta-500 text-terracotta-500")} />
        </button>

      </div>

      {/* Content Info */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Category & Origin */}
          {themeConfig.productCard.showCategory && (
            <p className="text-xs text-driftwood-500 mb-1">
              {product.subcategory || product.category}
            </p>
          )}

          <Link href={`/shop/${encodeURIComponent(product.slug)}`} className="block group/title">
            <h3 className="font-serif text-base font-semibold text-driftwood-950 group-hover/title:text-coastal-700 transition line-clamp-2">
              {product.name}
            </h3>
          </Link>
        </div>

        {/* Price & Mobile Add Button */}
        <div className="pt-3 mt-3 border-t border-sand-100 flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base sm:text-lg font-bold text-coastal-950">
              {priceStartsFrom(product) ? `From ${formatZAR(product.price)}` : formatZAR(product.price)}
            </span>
            {onSale && (
              <span className="text-sm text-driftwood-500 line-through">
                {formatZAR(product.originalPrice!)}
              </span>
            )}
          </div>

          <button
            onClick={handleQuickAdd}
            className={cn(
              "inline-flex items-center gap-1 px-2.5 py-1.5 text-white text-xs font-semibold shadow-sm transition flex-shrink-0",
              added ? "bg-emerald-600" : "bg-coastal-800 hover:bg-coastal-900"
            )}
            style={{ borderRadius: 'var(--radius-button)' }}
            aria-label={product.variants && product.variants.length > 0 ? "Choose options" : "Add to cart"}
          >
            {added ? <Check className="w-3.5 h-3.5" /> : <ShoppingBag className="w-3.5 h-3.5" />}
            <span>{added ? 'Added' : 'Add'}</span>
          </button>
        </div>
      </div>

    </div>
  );
}
