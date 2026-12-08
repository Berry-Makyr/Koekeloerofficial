'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Search, 
  ShoppingBag, 
  Heart, 
  User,
  Menu, 
  X, 
  Phone, 
  MapPin, 
  ChevronDown, 
  Compass,
  Sparkles
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { cn } from '@/lib/utils';
import { subcategoriesInUse } from '@/data/subcategories';

export default function Header() {
  const pathname = usePathname();
  const { cartCount, wishlist, setIsCartOpen, setIsSearchOpen, categories, products } = useShop();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
    setDropdownOpen(false);
  }, [pathname]);

  return (
    <header className={cn(
      "sticky top-0 z-40 w-full bg-sand-50/95 backdrop-blur-md transition-all duration-300 border-b",
      isScrolled ? "border-sand-200 shadow-soft py-2" : "border-sand-200/60 py-3 sm:py-4"
    )}>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          
          {/* Mobile menu button */}
          <div className="flex items-center lg:hidden flex-shrink-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 -ml-1 text-driftwood-800 hover:text-coastal-800 focus:outline-none"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 text-driftwood-700 hover:text-coastal-800 sm:hidden"
              aria-label="Open Search"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>

          {/* Brand Logo */}
          <div className="flex-1 lg:flex-none min-w-0 text-center lg:text-left px-1">
            <Link href="/" className="inline-block group max-w-full">
              <span className="block font-serif text-base sm:text-2xl lg:text-3xl tracking-wide sm:tracking-widest text-coastal-950 uppercase font-semibold group-hover:text-coastal-700 transition truncate">
                KOEKELOER
              </span>
              <span className="hidden sm:block text-[8px] sm:text-[10px] tracking-[0.15em] sm:tracking-[0.25em] text-sand-600 uppercase font-medium -mt-0.5 sm:-mt-1 truncate">
                Gansbaai & Struisbaai • Coastal Living
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-7 text-sm font-medium text-driftwood-800">
            <Link 
              href="/" 
              className={cn(
                "hover:text-coastal-700 transition py-1 relative",
                pathname === '/' && "text-coastal-800 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-coastal-600"
              )}
            >
              Home
            </Link>

            {/* Categories Dropdown */}
            <div 
              className="relative group py-2 -my-2"
              onMouseEnter={() => setDropdownOpen(true)}
              onMouseLeave={() => setDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className={cn(
                  "flex items-center gap-1 hover:text-coastal-700 transition py-1 text-driftwood-800",
                  pathname.startsWith('/shop') && "text-coastal-800 font-semibold"
                )}
              >
                <span>Shop Collections</span>
                <ChevronDown className={cn(
                  "w-4 h-4 text-driftwood-500 transition-transform duration-200",
                  dropdownOpen ? "rotate-180" : "group-hover:rotate-180"
                )} />
              </button>

              {/* Mega Dropdown Menu */}
              {dropdownOpen && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 z-50 pt-3">
                <div className="w-[720px] max-h-[70vh] overflow-y-auto bg-white rounded-xl shadow-lift border border-sand-200 p-6 grid grid-cols-2 lg:grid-cols-3 gap-3 transition animate-in fade-in duration-150">
                  <div className="col-span-2 lg:col-span-3 pb-2 border-b border-sand-100 flex items-center justify-between">
                    <span className="text-xs uppercase tracking-wider font-semibold text-sand-700">Browse Departments</span>
                    <Link href="/shop" className="text-xs text-coastal-600 hover:text-coastal-800 font-semibold flex items-center gap-1">
                      View All Products →
                    </Link>
                  </div>
                  {categories.map((cat) => {
                    const subs = subcategoriesInUse(cat.slug, products);
                    return (
                      <div key={cat.id} className="p-2.5 rounded-lg hover:bg-sand-50">
                        <Link
                          href={`/shop?category=${cat.slug}`}
                          className="group/item flex items-start gap-3"
                        >
                          <div className="w-10 h-10 rounded-md overflow-hidden bg-sand-100 flex-shrink-0 border border-sand-200">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={cat.image} alt={cat.name} className="w-full h-full object-cover group-hover/item:scale-105 transition" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-driftwood-900 group-hover/item:text-coastal-700 transition">
                              {cat.name}
                            </p>
                            <p className="text-xs text-driftwood-500 line-clamp-1">
                              {cat.description}
                            </p>
                          </div>
                        </Link>
                        {subs.length > 0 && (
                          <div className="mt-2 pl-[52px] flex flex-col gap-1">
                            {subs.map((sub) => (
                              <Link
                                key={sub.slug}
                                href={`/shop?category=${cat.slug}&sub=${sub.slug}`}
                                className="text-xs text-driftwood-600 hover:text-coastal-800"
                              >
                                {sub.name}
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div className="col-span-2 lg:col-span-3 bg-sand-100/60 p-3 rounded-lg flex items-center text-xs text-driftwood-700">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-terracotta-500" />
                      <span>Interiors for coastal living — Gansbaai & Struisbaai</span>
                    </div>
                  </div>
                </div>
                </div>
              )}
            </div>

            <Link 
              href="/shop?category=boutique-apparel" 
              className="hover:text-coastal-700 transition py-1 text-driftwood-800"
            >
              Boutique Apparel
            </Link>

            <Link 
              href="/stores" 
              className={cn(
                "hover:text-coastal-700 transition py-1 relative",
                pathname === '/stores' && "text-coastal-800 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-coastal-600"
              )}
            >
              Our Stores
            </Link>

            <Link 
              href="/about" 
              className={cn(
                "hover:text-coastal-700 transition py-1 relative",
                pathname === '/about' && "text-coastal-800 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-coastal-600"
              )}
            >
              Our Story
            </Link>

            <Link 
              href="/contact" 
              className={cn(
                "hover:text-coastal-700 transition py-1 relative",
                pathname === '/contact' && "text-coastal-800 font-semibold after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-coastal-600"
              )}
            >
              Contact
            </Link>
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center space-x-0.5 sm:space-x-2 flex-shrink-0">
            {/* Desktop Search Trigger */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 text-xs text-driftwood-600 bg-sand-100 hover:bg-sand-200/80 rounded-full border border-sand-300/60 transition"
              aria-label="Search catalog"
            >
              <Search className="w-3.5 h-3.5 text-driftwood-500" />
              <span>Search décor, furniture...</span>
              <kbd className="hidden md:inline-block bg-white px-1.5 py-0.5 rounded border border-sand-300 text-[10px] text-driftwood-400">⌘K</kbd>
            </button>

            {/* WhatsApp Quick Chat */}
            <a
              href="https://wa.me/27787030250?text=Hi%20Koekeloer%20Team,%20I'm%20browsing%20your%20online%20store%20and%20would%20like%20assistance."
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 px-3 py-1.5 rounded-full transition"
              title="Chat with us on WhatsApp"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>WhatsApp</span>
            </a>

            {/* User Account Link */}
            <Link
              href="/account"
              className="p-1.5 sm:p-2 text-driftwood-700 hover:text-coastal-800 transition"
              aria-label="My Account"
              title="My Account"
            >
              <User className="w-5 h-5" />
            </Link>

            {/* Wishlist Link - hidden on smallest screens to reduce header crowding */}
            <Link
              href="/shop?filter=wishlist"
              className="hidden sm:block p-1.5 sm:p-2 text-driftwood-700 hover:text-terracotta-600 transition relative"
              aria-label={`Wishlist (${wishlist.length} items)`}
              title="View Wishlist"
            >
              <Heart className={cn("w-5 h-5", wishlist.length > 0 && "fill-terracotta-500 text-terracotta-500")} />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-terracotta-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            {/* Cart Trigger */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="p-1.5 sm:p-2 text-coastal-900 hover:text-coastal-700 transition relative flex items-center"
              aria-label={`Cart (${cartCount} items)`}
            >
              <div className="relative">
                <ShoppingBag className="w-6 h-6" />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[20px] h-5 px-1 rounded-full bg-coastal-700 text-white text-[11px] font-bold flex items-center justify-center shadow-sm">
                    {cartCount}
                  </span>
                )}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-sand-200 bg-sand-50 px-4 pt-3 pb-6 space-y-4 shadow-lg animate-in slide-in-from-top duration-200">
          <div className="space-y-1">
            <Link
              href="/"
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Home
            </Link>
            <Link
              href="/shop"
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100 font-semibold"
            >
              All Products & Collections
            </Link>
            
            <div className="pl-4 py-1 space-y-1 border-l-2 border-sand-300 my-1">
              {categories.map((cat) => {
                const subs = subcategoriesInUse(cat.slug, products);
                return (
                  <div key={cat.id}>
                    <Link
                      href={`/shop?category=${cat.slug}`}
                      className="block px-2 py-1.5 text-sm text-driftwood-700 hover:text-coastal-800"
                    >
                      {cat.name}
                    </Link>
                    {subs.map((sub) => (
                      <Link
                        key={sub.slug}
                        href={`/shop?category=${cat.slug}&sub=${sub.slug}`}
                        className="block pl-4 pr-2 py-1 text-xs text-driftwood-500 hover:text-coastal-800"
                      >
                        {sub.name}
                      </Link>
                    ))}
                  </div>
                );
              })}
            </div>

            <Link
              href="/stores"
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Our Stores (Gansbaai & Struisbaai)
            </Link>
            <Link
              href="/about"
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Our Story & 40 Years of Retail
            </Link>
            <Link
              href="/contact"
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Contact Us
            </Link>
            <Link
              href="/account"
              className="block px-3 py-2 rounded-md text-base font-semibold text-driftwood-900 hover:bg-sand-100"
            >
              My Account & Orders
            </Link>
          </div>

          <div className="pt-3 border-t border-sand-200 flex flex-col gap-2">
            <a
              href="https://wa.me/27787030250?text=Hi%20Koekeloer%20Team,%20I'm%20browsing%20your%20online%20store%20and%20would%20like%20assistance."
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white font-medium py-2.5 rounded-lg text-sm shadow-sm"
            >
              <Phone className="w-4 h-4" />
              <span>WhatsApp Store Enquiries</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
