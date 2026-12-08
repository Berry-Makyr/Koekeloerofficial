'use client';

import React, { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { 
  SlidersHorizontal, 
  X, 
  Search, 
  RotateCcw,
  AlertCircle
} from 'lucide-react';
import ProductCard from '@/components/product/ProductCard';
import { useShop } from '@/context/ShopContext';
import { formatZAR, cn } from '@/lib/utils';
import { resolveCategorySlug } from '@/lib/category-aliases';
import { findSubcategory, subcategoriesInUse } from '@/data/subcategories';
import { compareShopProducts } from '@/lib/shop-order';

type ShopContentProps = {
  initialCategory?: string;
  initialSub?: string;
  initialSearch?: string;
  initialFilter?: string;
};

export default function ShopContent({
  initialCategory,
  initialSub,
  initialSearch,
  initialFilter,
}: ShopContentProps) {
  const router = useRouter();
  const { wishlist, products, categories, hydrateError, isHydrated } = useShop();

  const [selectedCategory, setSelectedCategory] = useState<string>(
    resolveCategorySlug(initialCategory || 'all')
  );
  const [selectedSub, setSelectedSub] = useState<string>(initialSub || '');
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch || '');
  const [selectedFilter, setSelectedFilter] = useState<string>(initialFilter || 'all');
  const [sortBy, setSortBy] = useState<string>('featured');
  const [priceRange, setPriceRange] = useState<number>(10000);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  // Sync when the server passes new URL search params (client navigations)
  useEffect(() => {
    const category = resolveCategorySlug(initialCategory || 'all');
    setSelectedCategory(category);
    setSearchQuery(initialSearch || '');
    setSelectedFilter(initialFilter || 'all');
    setSelectedSub(initialSub && findSubcategory(category, initialSub) ? initialSub : '');
  }, [initialCategory, initialSub, initialSearch, initialFilter]);

  const writeShopUrl = (category: string, sub: string, search = searchQuery, filter = selectedFilter) => {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (sub) params.set('sub', sub);
    if (search.trim()) params.set('search', search.trim());
    if (filter && filter !== 'all') params.set('filter', filter);
    const query = params.toString();
    router.push(query ? `/shop?${query}` : '/shop', { scroll: false });
  };

  const chooseCategory = (slug: string) => {
    setSelectedCategory(slug);
    setSelectedSub('');
    writeShopUrl(slug, '');
  };

  const chooseSub = (slug: string) => {
    setSelectedSub(slug);
    writeShopUrl(selectedCategory, slug);
  };

  const activeSub = findSubcategory(selectedCategory, selectedSub);

  const categoryOrder = useMemo(() => categories.map((category) => category.slug), [categories]);

  // Filter first, then order. Search, category, stock, and price filters are unchanged.
  // The default sort groups the same type of item and lists larger pieces first.
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // Category filter
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) {
        return false;
      }
      if (selectedSub && p.subcategorySlug !== selectedSub) {
        return false;
      }

      // Search query
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchCategory = p.category.toLowerCase().includes(q);
        const matchSub = (p.subcategory || '').toLowerCase().includes(q);
        const matchDesc = p.description.toLowerCase().includes(q);
        const matchTag = p.tags.some(t => t.toLowerCase().includes(q));
        if (!matchName && !matchCategory && !matchSub && !matchDesc && !matchTag) return false;
      }

      // Special filter
      if (selectedFilter === 'new' && !p.isNewArrival) return false;
      if (selectedFilter === 'wishlist' && !wishlist.includes(p.id)) return false;

      // The slider tops out at R10,000 and that end is labelled "R 10,000+".
      if (priceRange < 10000 && p.price > priceRange) return false;

      if (onlyInStock && p.stockStatus === 'out_of_stock') return false;

      return true;
    }).sort((a, b) => compareShopProducts(a, b, sortBy, categoryOrder));
  }, [products, selectedCategory, selectedSub, searchQuery, selectedFilter, priceRange, onlyInStock, sortBy, wishlist, categoryOrder]);

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSelectedSub('');
    setSearchQuery('');
    setSelectedFilter('all');
    setPriceRange(10000);
    setOnlyInStock(false);
    setSortBy('featured');
    router.push('/shop');
  };

  const activeFiltersCount = 
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedSub ? 1 : 0) +
    (searchQuery ? 1 : 0) +
    (selectedFilter !== 'all' ? 1 : 0) +
    (priceRange < 10000 ? 1 : 0) +
    (onlyInStock ? 1 : 0);

  const stockedCategories = categories.filter((category) =>
    products.some((product) => product.categorySlug === category.slug)
  );

  // Wait for DB catalogue before showing empty/filter states
  if (!isHydrated && products.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50 px-4">
        <p className="text-sm text-driftwood-500">Loading catalogue…</p>
      </div>
    );
  }

  if (hydrateError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-sand-50 px-4">
        <div className="max-w-md text-center space-y-4 bg-white border border-sand-200 rounded-3xl p-10 shadow-soft">
          <div className="w-14 h-14 rounded-full bg-sand-100 text-terracotta-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="font-serif text-2xl font-bold text-driftwood-950">Catalogue unavailable</h1>
          <p className="text-sm text-driftwood-600 leading-relaxed">{hydrateError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-coastal-800 hover:bg-coastal-900 text-white text-xs font-semibold px-6 py-3 rounded-xl transition"
          >
            Refresh page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-sand-50/50 min-h-screen py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Breadcrumb & Header */}
        <div className="mb-8">
          <div className="text-xs text-driftwood-500 mb-2">
            <span>Home</span> / <span className="text-driftwood-900 font-medium">Shop</span>
            {selectedCategory !== 'all' && (
              <span> / <button type="button" onClick={() => chooseCategory(selectedCategory)} className="text-coastal-800 font-semibold">{categories.find(c => c.slug === selectedCategory)?.name}</button></span>
            )}
            {activeSub && (
              <span> / <strong className="text-coastal-800">{activeSub.name}</strong></span>
            )}
            {selectedFilter === 'wishlist' && <span> / <strong>My Wishlist</strong></span>}
          </div>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-driftwood-950 leading-tight">
                {selectedFilter === 'wishlist' 
                  ? 'Wishlist'
                  : activeSub
                    ? activeSub.name
                    : selectedCategory !== 'all' 
                    ? categories.find(c => c.slug === selectedCategory)?.name || 'Shop'
                    : 'Shop'}
              </h1>
              <p className="text-xs sm:text-sm text-driftwood-600 mt-2 max-w-2xl">
                {activeSub
                  ? activeSub.description
                  : selectedCategory !== 'all'
                  ? categories.find(c => c.slug === selectedCategory)?.description
                  : 'Browse our signature assortment of coastal home accessories, handcrafted furniture, and artisan gifts.'}
              </p>
            </div>

            {/* Quick Status Count */}
            <div className="text-xs text-driftwood-500 flex-shrink-0">
              Showing <strong>{filteredProducts.length}</strong> of <strong>{products.length}</strong> items
            </div>
          </div>
        </div>

        {/* Toolbar Bar */}
        <div className="bg-white rounded-2xl p-3 sm:p-4 mb-6 sm:mb-8 shadow-soft border border-sand-200 flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          
          {/* Mobile Filter Trigger */}
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden flex items-center gap-2 px-3 sm:px-4 py-2 bg-sand-100 hover:bg-sand-200 text-driftwood-900 rounded-xl text-xs font-semibold flex-shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}</span>
          </button>

          {/* Search inside shop */}
          <div className="relative flex-1 min-w-0 w-full sm:min-w-[200px] sm:max-w-md order-last sm:order-none basis-full sm:basis-auto">
            <Search className="w-4 h-4 text-driftwood-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search products"
              className="w-full bg-sand-50 border border-sand-300/80 rounded-xl pl-9 pr-8 py-2 text-xs text-driftwood-900 placeholder-driftwood-400 focus:outline-none focus:border-coastal-700"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-driftwood-400 hover:text-driftwood-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Sort */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-driftwood-500 hidden sm:inline">Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-sand-50 border border-sand-300 text-driftwood-900 text-xs rounded-xl px-3 py-2 font-medium focus:outline-none focus:border-coastal-700"
              >
                <option value="featured">Type & size</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Highest Rated</option>
                <option value="newest">Newest Arrivals</option>
              </select>
            </div>
          </div>

        </div>

        {/* Active Filter Pills Bar */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            <span className="text-xs text-driftwood-500 font-medium">Active filters:</span>
            
            {selectedCategory !== 'all' && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full">
                Category: {categories.find(c => c.slug === selectedCategory)?.name}
                <button onClick={() => chooseCategory('all')}><X className="w-3 h-3" /></button>
              </span>
            )}
            {activeSub && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full">
                {activeSub.name}
                <button onClick={() => chooseSub('')}><X className="w-3 h-3" /></button>
              </span>
            )}

            {searchQuery && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full">
                Search: &ldquo;{searchQuery}&rdquo;
                <button onClick={() => setSearchQuery('')}><X className="w-3 h-3" /></button>
              </span>
            )}

            {selectedFilter !== 'all' && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full capitalize">
                Filter: {selectedFilter}
                <button onClick={() => setSelectedFilter('all')}><X className="w-3 h-3" /></button>
              </span>
            )}

            {priceRange < 10000 && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full">
                Under {formatZAR(priceRange)}
                <button onClick={() => setPriceRange(10000)}><X className="w-3 h-3" /></button>
              </span>
            )}

            {onlyInStock && (
              <span className="inline-flex items-center gap-1 text-xs bg-coastal-100 text-coastal-900 px-3 py-1 rounded-full">
                In Stock Only
                <button onClick={() => setOnlyInStock(false)}><X className="w-3 h-3" /></button>
              </span>
            )}

            <button
              onClick={handleResetFilters}
              className="text-xs text-coastal-700 hover:text-coastal-950 underline font-semibold ml-2 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Reset All
            </button>
          </div>
        )}

        {/* Main Content Layout: Sidebar + Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Desktop Filter Sidebar */}
          <aside className="hidden lg:block lg:col-span-1 space-y-6">
            
            {/* Categories Menu */}
            <div className="bg-white rounded-2xl p-5 border border-sand-200 shadow-soft">
              <h3 className="font-serif text-base font-bold text-driftwood-950 mb-4 pb-2 border-b border-sand-100">
                Departments
              </h3>
              <ul className="space-y-1.5 text-xs">
                <li>
                  <button
                    onClick={() => chooseCategory('all')}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2 rounded-lg font-semibold transition text-left",
                      selectedCategory === 'all'
                        ? "bg-coastal-900 text-sand-50"
                        : "text-driftwood-700 hover:bg-sand-100"
                    )}
                  >
                    <span>All Products</span>
                    <span className="text-[11px] opacity-75">{products.length}</span>
                  </button>
                </li>
                {stockedCategories.map((cat) => {
                  const count = products.filter(p => p.categorySlug === cat.slug).length;
                  const subs = selectedCategory === cat.slug ? subcategoriesInUse(cat.slug, products) : [];
                  return (
                    <li key={cat.id}>
                      <button
                        onClick={() => chooseCategory(cat.slug)}
                        className={cn(
                          "w-full flex items-center justify-between px-3 py-2 rounded-lg font-medium transition text-left",
                          selectedCategory === cat.slug
                            ? "bg-coastal-900 text-sand-50 font-semibold"
                            : "text-driftwood-700 hover:bg-sand-100"
                        )}
                      >
                        <span className="line-clamp-1">{cat.name}</span>
                        <span className="text-[11px] opacity-75 ml-1">{count}</span>
                      </button>
                      {subs.length > 0 && (
                        <ul className="mt-1 mb-2 ml-3 space-y-1 border-l border-sand-200 pl-2">
                          <li>
                            <button
                              type="button"
                              onClick={() => chooseSub('')}
                              className={cn(
                                "w-full text-left px-2 py-1 rounded-md text-[11px]",
                                !selectedSub ? "text-coastal-900 font-semibold" : "text-driftwood-600 hover:text-coastal-800"
                              )}
                            >
                              All {cat.name}
                            </button>
                          </li>
                          {subs.map((sub) => {
                            const subCount = products.filter(
                              (product) => product.categorySlug === cat.slug && product.subcategorySlug === sub.slug
                            ).length;
                            return (
                              <li key={sub.slug}>
                                <button
                                  type="button"
                                  onClick={() => chooseSub(sub.slug)}
                                  className={cn(
                                    "w-full flex items-center justify-between text-left px-2 py-1 rounded-md text-[11px]",
                                    selectedSub === sub.slug
                                      ? "bg-sand-100 text-coastal-900 font-semibold"
                                      : "text-driftwood-600 hover:text-coastal-800"
                                  )}
                                >
                                  <span>{sub.name}</span>
                                  <span className="opacity-70">{subCount}</span>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Price Filter Slider */}
            <div className="bg-white rounded-2xl p-5 border border-sand-200 shadow-soft">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif text-base font-bold text-driftwood-950">
                  Price Limit
                </h3>
                <span className="text-xs font-bold text-coastal-800">
                  {priceRange >= 10000 ? 'R 10,000+' : `Up to ${formatZAR(priceRange)}`}
                </span>
              </div>
              <input
                type="range"
                min="300"
                max="10000"
                step="100"
                value={priceRange}
                onChange={(e) => setPriceRange(Number(e.target.value))}
                className="w-full accent-coastal-700 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-driftwood-400 mt-1">
                <span>R 300</span>
                <span>R 10,000+</span>
              </div>
            </div>

            {/* Store In-Stock Availability */}
            <div className="bg-white rounded-2xl p-5 border border-sand-200 shadow-soft">
              <h3 className="font-serif text-base font-bold text-driftwood-950 mb-3 pb-2 border-b border-sand-100">
                Availability
              </h3>
              <label className="flex items-center gap-2 text-xs text-driftwood-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="rounded border-sand-300 text-coastal-700 accent-coastal-700"
                />
                <span>In Stock at Our Showrooms</span>
              </label>
            </div>

          </aside>

          {/* Product Grid Area */}
          <main className="lg:col-span-3">
            {filteredProducts.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 text-center border border-sand-200 shadow-soft space-y-4">
                <div className="w-16 h-16 rounded-full bg-sand-100 flex items-center justify-center mx-auto text-driftwood-400">
                  <Search className="w-8 h-8" />
                </div>
                <h3 className="font-serif text-xl font-bold text-driftwood-900">
                  {products.length === 0 ? 'No products available' : 'No matching products found'}
                </h3>
                <p className="text-xs sm:text-sm text-driftwood-500 max-w-md mx-auto">
                  {products.length === 0
                    ? 'Our online catalogue is empty right now. Please check back soon or visit our Gansbaai showroom.'
                    : 'We couldn’t find any items matching your active filter criteria. Try clearing some filters or searching for another term.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {products.length > 0 && (
                    <button
                      onClick={handleResetFilters}
                      className="bg-coastal-800 hover:bg-coastal-900 text-white text-xs font-semibold px-6 py-3 rounded-xl transition"
                    >
                      Reset All Filters
                    </button>
                  )}
                  <Link
                    href="/contact"
                    className="bg-white hover:bg-sand-100 text-driftwood-900 text-xs font-semibold px-6 py-3 rounded-xl border border-sand-300 transition"
                  >
                    Contact Showroom
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </main>

        </div>

      </div>

      {/* Mobile Filters Slide-in Modal */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative w-full max-w-xs bg-white h-full shadow-2xl p-6 overflow-y-auto z-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-sand-200 mb-6">
                <h3 className="font-serif text-lg font-bold text-driftwood-950">Filters</h3>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1 text-driftwood-500 hover:text-driftwood-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Mobile Categories */}
              <div className="space-y-3 mb-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sand-700">Category</h4>
                <div className="space-y-1">
                  <button
                    onClick={() => { chooseCategory('all'); setMobileFiltersOpen(false); }}
                    className={cn(
                      "w-full text-left px-3 py-2 rounded-lg text-xs font-medium",
                      selectedCategory === 'all' ? "bg-coastal-900 text-white font-semibold" : "text-driftwood-700 hover:bg-sand-100"
                    )}
                  >
                    All products
                  </button>
                  {stockedCategories.map((c) => (
                    <div key={c.id}>
                      <button
                        onClick={() => chooseCategory(c.slug)}
                        className={cn(
                          "w-full text-left px-3 py-2 rounded-lg text-xs font-medium",
                          selectedCategory === c.slug ? "bg-coastal-900 text-white font-semibold" : "text-driftwood-700 hover:bg-sand-100"
                        )}
                      >
                        {c.name}
                      </button>
                      {selectedCategory === c.slug && subcategoriesInUse(c.slug, products).length > 0 && (
                        <div className="ml-3 mt-1 mb-2 space-y-1 border-l border-sand-200 pl-2">
                          {subcategoriesInUse(c.slug, products).map((sub) => (
                            <button
                              key={sub.slug}
                              type="button"
                              onClick={() => { chooseSub(sub.slug); setMobileFiltersOpen(false); }}
                              className={cn(
                                "block w-full text-left px-2 py-1.5 rounded-md text-xs",
                                selectedSub === sub.slug ? "text-coastal-900 font-semibold" : "text-driftwood-600"
                              )}
                            >
                              {sub.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-driftwood-700 mb-6 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyInStock}
                  onChange={(e) => setOnlyInStock(e.target.checked)}
                  className="accent-coastal-700"
                />
                In stock
              </label>

              {/* Mobile Price */}
              <div className="mb-6">
                <h4 className="text-xs font-bold uppercase tracking-wider text-sand-700 mb-2">Price Limit ({priceRange >= 10000 ? 'R 10,000+' : formatZAR(priceRange)})</h4>
                <input
                  type="range"
                  min="300"
                  max="10000"
                  step="100"
                  value={priceRange}
                  onChange={(e) => setPriceRange(Number(e.target.value))}
                  className="w-full accent-coastal-700"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-sand-200 space-y-2">
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-3 bg-coastal-800 text-white rounded-xl text-xs font-semibold"
              >
                Show {filteredProducts.length} Results
              </button>
              <button
                onClick={handleResetFilters}
                className="w-full py-2.5 bg-sand-100 text-driftwood-800 rounded-xl text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
