'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { whatsappLink } from '@/lib/store-info';
import { usePublicSettings } from '@/lib/use-store-locations';
import { 
  Search, 
  ShoppingBag, 
  Heart, 
  User,
  Menu, 
  X, 
  Phone,
  ChevronDown,
} from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import { cn } from '@/lib/utils';
import { subcategoriesInUse } from '@/data/subcategories';

export default function Header() {
  const { contact } = usePublicSettings();
  const whatsappHref = whatsappLink(
    contact.whatsapp,
    "Hi Koekeloer Team, I'm browsing your online store and would like assistance."
  );
  const pathname = usePathname();
  const { cartCount, wishlist, setIsCartOpen, setIsSearchOpen, categories, products, themeConfig } =
    useShop();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [menuDepartment, setMenuDepartment] = useState<string | null>(null);
  const [mobileDepartment, setMobileDepartment] = useState<string | null>(null);

  const stockedCategories = categories.filter((category) =>
    products.some((product) => product.categorySlug === category.slug)
  );
  const activeMenuDepartment =
    stockedCategories.find((category) => category.slug === menuDepartment) || stockedCategories[0];
  const menuSubs = activeMenuDepartment
    ? subcategoriesInUse(activeMenuDepartment.slug, products)
    : [];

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
    setMobileDepartment(null);
  }, [pathname]);

  const closeMenus = () => {
    setDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <header className={cn(
      "z-40 w-full theme-header-shell backdrop-blur-md transition-all duration-300 border-b",
      themeConfig.header.sticky ? "sticky top-0" : "relative",
      isScrolled ? "border-sand-200 shadow-soft py-2" : "border-sand-200/60 py-3 sm:py-4"
    )}>
      <div className="theme-container">
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          
          {/* Mobile menu button */}
          <div className="flex items-center lg:hidden flex-shrink-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 -ml-1 focus:outline-none opacity-90 hover:opacity-100"
              aria-label="Toggle Navigation Menu"
              style={{ color: 'var(--theme-header-text)' }}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
            <button
              onClick={() => setIsSearchOpen(true)}
              className="p-2 sm:hidden opacity-80 hover:opacity-100"
              aria-label="Open Search"
              style={{ color: 'var(--theme-header-text)' }}
            >
              <Search className="w-5 h-5" />
            </button>
          </div>

          {/* Brand mark */}
          <div className="flex-1 lg:flex-none min-w-0 text-center lg:text-left px-1">
            <Link href="/" className="inline-flex items-center gap-2 sm:gap-3 group max-w-full min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/koekeloer-logo.png"
                alt="Koekeloer"
                className="brand-logo"
              />
              <span className="hidden lg:flex flex-col items-start min-w-0 text-left">
                <span
                  className="font-serif text-[1.35rem] leading-none font-bold tracking-tight"
                  style={{ color: 'var(--theme-header-text)' }}
                >
                  Koekeloer
                </span>
                <span
                  className="text-[10px] tracking-[0.16em] uppercase font-medium mt-1 whitespace-nowrap opacity-70"
                  style={{ color: 'var(--theme-header-text)' }}
                >
                  Gansbaai & Struisbaai
                </span>
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center space-x-7 text-sm font-medium text-driftwood-800">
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
                <span>Shop</span>
                <ChevronDown className={cn(
                  "w-4 h-4 text-driftwood-500 transition-transform duration-200",
                  dropdownOpen ? "rotate-180" : "group-hover:rotate-180"
                )} />
              </button>

              {/* Mega Dropdown — pt-2 bridges the visual gap so hover doesn't drop */}
              {dropdownOpen && (
                <div className="absolute top-full left-0 z-50 pt-2">
                  <div className="w-[460px] max-h-[70vh] overflow-hidden bg-white rounded-xl shadow-lift border border-sand-200 grid grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                    <div className="border-r border-sand-100 py-2 overflow-y-auto max-h-[70vh]">
                      <Link
                        href="/shop"
                        onClick={closeMenus}
                        className="block px-4 py-2 text-sm font-semibold text-coastal-800 hover:bg-sand-50"
                      >
                        All products
                      </Link>
                      {stockedCategories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/shop?category=${cat.slug}`}
                          onClick={closeMenus}
                          onMouseEnter={() => setMenuDepartment(cat.slug)}
                          className={cn(
                            "block px-4 py-2 text-sm text-driftwood-800 hover:bg-sand-50",
                            activeMenuDepartment?.slug === cat.slug && "bg-sand-50 font-semibold text-coastal-900"
                          )}
                        >
                          {cat.name}
                        </Link>
                      ))}
                    </div>
                    <div className="py-2 overflow-y-auto max-h-[70vh]">
                      {activeMenuDepartment && (
                        <Link
                          href={`/shop?category=${activeMenuDepartment.slug}`}
                          onClick={closeMenus}
                          className="block px-4 py-2 text-xs font-semibold uppercase tracking-wider text-sand-700 hover:text-coastal-800"
                        >
                          All {activeMenuDepartment.name}
                        </Link>
                      )}
                      {menuSubs.map((sub) => (
                        <Link
                          key={sub.slug}
                          href={`/shop?category=${activeMenuDepartment?.slug}&sub=${sub.slug}`}
                          onClick={closeMenus}
                          className="block px-4 py-1.5 text-sm text-driftwood-700 hover:bg-sand-50 hover:text-coastal-800"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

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
              href={whatsappHref || 'https://wa.me/27787030250'}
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
              href="/shop"
              onClick={closeMenus}
              className="block px-3 py-2 rounded-md text-base font-semibold text-driftwood-900 hover:bg-sand-100"
            >
              Shop all
            </Link>

            {stockedCategories.map((cat) => {
              const subs = subcategoriesInUse(cat.slug, products);
              const open = mobileDepartment === cat.slug;
              return (
                <div key={cat.id}>
                  <div className="flex items-center">
                    <Link
                      href={`/shop?category=${cat.slug}`}
                      onClick={closeMenus}
                      className="flex-1 block px-3 py-2 text-base font-medium text-driftwood-800 hover:bg-sand-100 rounded-md"
                    >
                      {cat.name}
                    </Link>
                    {subs.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setMobileDepartment(open ? null : cat.slug)}
                        className="p-2 text-driftwood-500"
                        aria-expanded={open}
                        aria-label={`${open ? 'Hide' : 'Show'} ${cat.name} categories`}
                      >
                        <ChevronDown className={cn("w-4 h-4 transition-transform", open && "rotate-180")} />
                      </button>
                    )}
                  </div>
                  {open && (
                    <div className="pl-4 pb-1">
                      {subs.map((sub) => (
                        <Link
                          key={sub.slug}
                          href={`/shop?category=${cat.slug}&sub=${sub.slug}`}
                          onClick={closeMenus}
                          className="block px-3 py-1.5 text-sm text-driftwood-600 hover:text-coastal-800"
                        >
                          {sub.name}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <Link
              href="/stores"
              onClick={closeMenus}
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Our Stores
            </Link>
            <Link
              href="/contact"
              onClick={closeMenus}
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Contact
            </Link>
            <Link
              href="/account"
              onClick={closeMenus}
              className="block px-3 py-2 rounded-md text-base font-medium text-driftwood-900 hover:bg-sand-100"
            >
              Account
            </Link>
          </div>

          <div className="pt-3 border-t border-sand-200 flex flex-col gap-2">
            <a
              href={whatsappHref || 'https://wa.me/27787030250'}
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
