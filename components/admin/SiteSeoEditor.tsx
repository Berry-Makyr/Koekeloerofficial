'use client';

import React, { useState } from 'react';
import { Globe, Save, Loader2, Check } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import type { PageSeo, SiteSeoConfig } from '@/types';
import SeoFieldsEditor from '@/components/admin/SeoFieldsEditor';
import ImagePicker from '@/components/admin/ImagePicker';
import { emptyPageSeo, mergeSiteSeo } from '@/lib/seo';
import { cn } from '@/lib/utils';

const PAGE_KEYS: { id: keyof SiteSeoConfig['pages']; label: string }[] = [
  { id: 'home', label: 'Homepage' },
  { id: 'shop', label: 'Shop catalog' },
  { id: 'about', label: 'About' },
  { id: 'stores', label: 'Stores' },
  { id: 'contact', label: 'Contact' },
  { id: 'checkout', label: 'Checkout' },
];

async function persistSeo(seo: SiteSeoConfig) {
  const res = await fetch('/api/admin/seo', {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seo }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to save SEO');
  return data.seo as SiteSeoConfig;
}

export default function SiteSeoEditor({ onSaved }: { onSaved?: () => void }) {
  const { siteContent, updateSiteContent, updateProduct, updateCategory, products, categories } =
    useShop();
  const seo = mergeSiteSeo(siteContent.seo);
  const [pageTab, setPageTab] = useState<keyof SiteSeoConfig['pages']>('home');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [productId, setProductId] = useState(products[0]?.id || '');
  const [categorySlug, setCategorySlug] = useState(categories[0]?.slug || '');

  const patchSeo = (partial: Partial<SiteSeoConfig>) => {
    updateSiteContent({ seo: mergeSiteSeo({ ...seo, ...partial }) });
  };

  const patchPage = (key: keyof SiteSeoConfig['pages'], page: PageSeo) => {
    patchSeo({
      pages: {
        ...seo.pages,
        [key]: page,
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const productMap: Record<string, PageSeo> = { ...(seo.products || {}) };
      for (const p of products) {
        if (p.seo && (p.seo.title || p.seo.description || p.seo.keywords || p.seo.ogImage || p.seo.noIndex)) {
          productMap[p.id] = p.seo;
        }
      }
      const categoryMap: Record<string, PageSeo> = { ...(seo.categories || {}) };
      for (const c of categories) {
        if (c.seo && (c.seo.title || c.seo.description || c.seo.keywords || c.seo.ogImage || c.seo.noIndex)) {
          categoryMap[c.slug] = c.seo;
        }
      }
      const next = mergeSiteSeo({ ...seo, products: productMap, categories: categoryMap });
      updateSiteContent({ seo: next });
      await persistSeo(next);
      setSaved(true);
      onSaved?.();
      setTimeout(() => setSaved(false), 2500);
    } catch (err: any) {
      setError(err.message || 'Could not save SEO');
    } finally {
      setSaving(false);
    }
  };

  const selectedProduct = products.find((p) => p.id === productId) || products[0];
  const selectedCategory = categories.find((c) => c.slug === categorySlug) || categories[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2">
          <div className="p-2 rounded-xl bg-coastal-900 text-white">
            <Globe className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-bold text-driftwood-950">SEO settings</h3>
            <p className="text-xs text-driftwood-500">
              Sitewide defaults, page listings, and product/category overrides. Saved to the database for Google.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-coastal-900 hover:bg-coastal-800 disabled:opacity-60 text-white text-xs font-bold"
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : saved ? (
            <Check className="w-3.5 h-3.5" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          {saving ? 'Saving…' : saved ? 'Saved' : 'Save SEO to live site'}
        </button>
      </div>

      {error && (
        <p className="text-xs text-terracotta-700 bg-terracotta-50 border border-terracotta-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <div className="bg-white border border-sand-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h4 className="text-sm font-bold text-driftwood-950">Site defaults</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Site name
            </label>
            <input
              value={seo.siteName}
              onChange={(e) => patchSeo({ siteName: e.target.value })}
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Canonical base URL
            </label>
            <input
              value={seo.canonicalBase}
              onChange={(e) => patchSeo({ canonicalBase: e.target.value })}
              placeholder="https://koekeloerofficial.vercel.app"
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Default title
            </label>
            <input
              value={seo.defaultTitle}
              onChange={(e) => patchSeo({ defaultTitle: e.target.value })}
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Title template
            </label>
            <input
              value={seo.titleTemplate}
              onChange={(e) => patchSeo({ titleTemplate: e.target.value })}
              placeholder="%s | Koekeloer Gansbaai"
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Default description
            </label>
            <textarea
              rows={3}
              value={seo.defaultDescription}
              onChange={(e) => patchSeo({ defaultDescription: e.target.value })}
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Default keywords
            </label>
            <input
              value={seo.keywords}
              onChange={(e) => patchSeo({ keywords: e.target.value })}
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
              Twitter / X handle
            </label>
            <input
              value={seo.twitterHandle || ''}
              onChange={(e) => patchSeo({ twitterHandle: e.target.value })}
              placeholder="@koekeloer"
              className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
            />
          </div>
          <label className="flex items-center gap-2 p-3 bg-sand-50 rounded-xl border border-sand-200 cursor-pointer self-end">
            <input
              type="checkbox"
              checked={seo.robotsIndex}
              onChange={(e) => patchSeo({ robotsIndex: e.target.checked })}
              className="accent-coastal-800"
            />
            <span className="text-xs font-semibold text-driftwood-800">
              Allow search engines to index the site
            </span>
          </label>
        </div>
        <ImagePicker
          label="Default social / Open Graph image"
          value={seo.ogImage}
          onChange={(url) => patchSeo({ ogImage: url })}
          aspectClassName="aspect-video max-h-40"
        />
      </div>

      <div className="bg-white border border-sand-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h4 className="text-sm font-bold text-driftwood-950">Page SEO</h4>
        <div className="flex flex-wrap gap-2">
          {PAGE_KEYS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPageTab(p.id)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-[11px] font-bold border transition',
                pageTab === p.id
                  ? 'bg-coastal-900 text-white border-coastal-900'
                  : 'bg-sand-50 text-driftwood-700 border-sand-200 hover:border-driftwood-400'
              )}
            >
              {p.label}
            </button>
          ))}
        </div>
        <SeoFieldsEditor
          value={seo.pages[pageTab] || emptyPageSeo()}
          onChange={(page) => patchPage(pageTab, page)}
        />
      </div>

      <div className="bg-white border border-sand-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h4 className="text-sm font-bold text-driftwood-950">Product SEO override</h4>
        <select
          value={selectedProduct?.id || ''}
          onChange={(e) => setProductId(e.target.value)}
          className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
        >
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {selectedProduct && (
          <SeoFieldsEditor
            value={selectedProduct.seo || seo.products?.[selectedProduct.id] || emptyPageSeo()}
            onChange={(page) => {
              updateProduct(selectedProduct.id, { seo: page });
              patchSeo({
                products: {
                  ...(seo.products || {}),
                  [selectedProduct.id]: page,
                },
              });
            }}
            titlePlaceholder={selectedProduct.name}
            descriptionPlaceholder={selectedProduct.shortDescription || selectedProduct.description}
          />
        )}
      </div>

      <div className="bg-white border border-sand-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <h4 className="text-sm font-bold text-driftwood-950">Category SEO override</h4>
        <select
          value={selectedCategory?.slug || ''}
          onChange={(e) => setCategorySlug(e.target.value)}
          className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs focus:outline-none focus:border-coastal-700"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        {selectedCategory && (
          <SeoFieldsEditor
            value={
              selectedCategory.seo ||
              seo.categories?.[selectedCategory.slug] ||
              emptyPageSeo()
            }
            onChange={(page) => {
              updateCategory(selectedCategory.id, { seo: page });
              patchSeo({
                categories: {
                  ...(seo.categories || {}),
                  [selectedCategory.slug]: page,
                },
              });
            }}
            titlePlaceholder={selectedCategory.name}
            descriptionPlaceholder={selectedCategory.description}
          />
        )}
      </div>
    </div>
  );
}
