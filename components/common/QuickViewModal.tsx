'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { 
  X, 
  Check, 
  ShoppingBag, 
  Heart, 
  Phone, 
  Truck, 
  ShieldCheck, 
  ArrowRight,
  ZoomIn,
} from 'lucide-react';
import ImageLightbox from '@/components/ImageLightbox';
import { useShop } from '@/context/ShopContext';
import { formatZAR, cn } from '@/lib/utils';
import { selectedUnitPrice, selectedVariantGallery } from '@/lib/variant-price';
import { normalizeProductImages } from '@/lib/product-images';
import { ProductRatingSummary } from '@/components/product/ProductReviews';
import { whatsappLink } from '@/lib/store-info';
import { usePublicSettings } from '@/lib/use-store-locations';

export default function QuickViewModal() {
  const { contact } = usePublicSettings();
  const { quickViewProduct, setQuickViewProduct, addToCart, isInWishlist, toggleWishlist } = useShop();
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [addedAnimation, setAddedAnimation] = useState(false);
  const [reviewStats, setReviewStats] = useState<{ averageRating: number; reviewCount: number } | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);

  const galleryImages =
    (quickViewProduct
      ? selectedVariantGallery(quickViewProduct, selectedVariants)
      : undefined) ?? normalizeProductImages(quickViewProduct?.images);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedImage(0);
      setQuantity(1);
      setZoomOpen(false);
      setReviewStats(null);
      // Initialize default variants
      const initialVariants: Record<string, string> = {};
      quickViewProduct.variants?.forEach((v) => {
        if (v.options[0]) initialVariants[v.type] = v.options[0].label;
      });
      setSelectedVariants(initialVariants);

      let cancelled = false;
      (async () => {
        try {
          const res = await fetch(
            `/api/reviews?productId=${encodeURIComponent(quickViewProduct.id)}`,
            { credentials: 'include' }
          );
          if (!res.ok) return;
          const data = await res.json();
          if (!cancelled) {
            setReviewStats({
              averageRating: data.averageRating || 0,
              reviewCount: data.reviewCount || 0,
            });
          }
        } catch {
          // ignore
        }
      })();
      return () => {
        cancelled = true;
      };
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const isFavorite = isInWishlist(quickViewProduct.id);

  const handleAddToCart = () => {
    addToCart(quickViewProduct, quantity, selectedVariants);
    setAddedAnimation(true);
    setTimeout(() => {
      setAddedAnimation(false);
      setQuickViewProduct(null);
    }, 700);
  };

  const whatsAppMessage = `Hi Koekeloer! I'm interested in the "${quickViewProduct.name}" (${formatZAR(selectedUnitPrice(quickViewProduct, selectedVariants))}) shown on your website. Is this available at your Gansbaai store?`;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      
      {/* Backdrop */}
      <div 
        className="fixed inset-0" 
        onClick={() => setQuickViewProduct(null)}
        aria-hidden="true" 
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-sand-200 overflow-hidden z-10 grid grid-cols-1 md:grid-cols-2 max-h-[90vh]">
        
        {/* Close Button */}
        <button
          onClick={() => setQuickViewProduct(null)}
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/80 hover:bg-white text-driftwood-700 hover:text-driftwood-950 shadow-sm transition"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left: Product Images */}
        <div className="bg-sand-100/50 p-6 flex flex-col justify-between border-b md:border-b-0 md:border-r border-sand-200 overflow-y-auto">
          <div className="relative aspect-square rounded-xl overflow-hidden bg-white shadow-soft">
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="block w-full h-full"
              aria-label={`Enlarge photo of ${quickViewProduct.name}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={galleryImages[selectedImage] || galleryImages[0]}
                alt={quickViewProduct.name}
                className="theme-product-photo"
              />
              <span className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/90 text-[11px] font-semibold text-driftwood-900 shadow pointer-events-none">
                <ZoomIn className="w-3.5 h-3.5" />
                Zoom
              </span>
            </button>
            {quickViewProduct.badges && quickViewProduct.badges.length > 0 && (
              <div className="absolute top-3 left-3 flex flex-col gap-1.5">
                {quickViewProduct.badges.map((b) => (
                  <span
                    key={b}
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider shadow-sm",
                      b === 'Handmade' ? 'bg-coastal-800 text-sand-100' :
                      b === 'New' ? 'bg-sage-700 text-white' : 'bg-driftwood-800 text-white'
                    )}
                  >
                    {b}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Thumbnails */}
          {galleryImages.length > 1 && (
            <div className="flex items-center gap-2 mt-4 overflow-x-auto pb-1">
              {galleryImages.map((img, idx) => (
                <button
                  key={idx}
                  onClick={() => setSelectedImage(idx)}
                  className={cn(
                    "w-16 h-16 rounded-lg overflow-hidden border-2 flex-shrink-0 transition bg-white",
                    selectedImage === idx ? "border-coastal-700" : "border-sand-200 opacity-70 hover:opacity-100"
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img} alt="Thumbnail" className="theme-product-photo theme-product-photo--thumb" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Details & Purchase Form */}
        <div className="p-6 md:p-8 flex flex-col justify-between overflow-y-auto max-h-[85vh]">
          <div>
            {/* Category and Rating */}
            <div className="flex items-center justify-between text-xs text-driftwood-500 mb-2">
              <span className="uppercase tracking-wider font-semibold text-sand-600">
                {quickViewProduct.category}
              </span>
              {reviewStats ? (
                <ProductRatingSummary
                  averageRating={reviewStats.averageRating}
                  reviewCount={reviewStats.reviewCount}
                />
              ) : null}
            </div>

            {/* Title */}
            <h3 className="font-serif text-2xl font-semibold text-driftwood-950 mb-2">
              {quickViewProduct.name}
            </h3>

            {/* Pricing */}
            <div className="flex items-baseline gap-3 mb-4">
              <span className="text-2xl font-bold text-coastal-900">
                {formatZAR(selectedUnitPrice(quickViewProduct, selectedVariants))}
              </span>
            </div>

            {/* Short Description */}
            <p className="text-xs sm:text-sm text-driftwood-600 leading-relaxed mb-5">
              {quickViewProduct.description}
            </p>

            {/* Variants selection */}
            {quickViewProduct.variants && quickViewProduct.variants.map((v) => (
              <div key={v.type} className="mb-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-driftwood-700 mb-2">
                  Select {v.type}: <span className="text-coastal-800 capitalize font-normal">{selectedVariants[v.type]}</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {v.options.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => {
                        setSelectedVariants((prev) => ({ ...prev, [v.type]: opt.label }));
                        setSelectedImage(0);
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-medium border transition",
                        selectedVariants[v.type] === opt.label
                          ? "bg-coastal-900 text-white border-coastal-900 shadow-sm"
                          : "bg-white text-driftwood-700 border-sand-300 hover:border-driftwood-500"
                      )}
                    >
                      {opt.label}
                      {v.options.some((item) => item.price !== opt.price) ? ` · ${formatZAR(opt.price)}` : ''}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Stock status indicator */}
            <div className="flex items-center gap-2 text-xs mb-5">
              {quickViewProduct.stockStatus === 'out_of_stock' ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-terracotta-500" />
                  <span className="text-terracotta-800 font-medium">Currently out of stock</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-emerald-800 font-medium">
                    In stock
                    {typeof quickViewProduct.stockCount === 'number'
                      ? ` (${quickViewProduct.stockCount} available)`
                      : ''}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-4 border-t border-sand-200 space-y-3">
            <div className="flex items-center gap-3">
              {/* Quantity Counter */}
              <div className="flex items-center border border-sand-300 rounded-xl overflow-hidden bg-sand-50">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-3 py-2 text-driftwood-700 hover:bg-sand-200 transition"
                  aria-label="Decrease quantity"
                >
                  -
                </button>
                <span className="px-3 py-2 text-xs font-bold text-driftwood-900 min-w-[32px] text-center">
                  {quantity}
                </span>
                <button
                  onClick={() => setQuantity(quantity + 1)}
                  className="px-3 py-2 text-driftwood-700 hover:bg-sand-200 transition"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              {/* Add to Cart */}
              <button
                onClick={handleAddToCart}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-semibold text-xs sm:text-sm shadow-sm transition",
                  addedAnimation
                    ? "bg-emerald-600 text-white"
                    : "bg-coastal-800 hover:bg-coastal-900 text-white"
                )}
              >
                {addedAnimation ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added to Cart!</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Add to Cart • {formatZAR(selectedUnitPrice(quickViewProduct, selectedVariants) * quantity)}</span>
                  </>
                )}
              </button>

              {/* Wishlist Button */}
              <button
                onClick={() => toggleWishlist(quickViewProduct.id)}
                className="p-3 rounded-xl border border-sand-300 hover:bg-sand-100 text-driftwood-700 transition"
                aria-label="Toggle Wishlist"
              >
                <Heart className={cn("w-5 h-5", isFavorite && "fill-terracotta-500 text-terracotta-500")} />
              </button>
            </div>

            {/* Direct WhatsApp and Full Page Links */}
            <div className="flex items-center justify-between text-xs pt-1">
              <a
                href={whatsappLink(contact.whatsapp, whatsAppMessage) || 'https://wa.me/27787030250'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:text-emerald-800 font-medium flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Ask about this item on WhatsApp</span>
              </a>

              <Link
                href={`/shop/${quickViewProduct.slug}`}
                onClick={() => setQuickViewProduct(null)}
                className="text-coastal-700 hover:text-coastal-900 font-semibold flex items-center gap-1"
              >
                <span>View Full Details</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

        </div>

      </div>
      {zoomOpen && (
        <ImageLightbox
          images={galleryImages}
          startIndex={selectedImage}
          alt={quickViewProduct.name}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
}
