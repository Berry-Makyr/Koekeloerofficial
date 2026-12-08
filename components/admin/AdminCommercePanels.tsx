'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Package,
  Plus,
  RefreshCw,
  Save,
  ShoppingBag,
  Tag,
  TrendingUp,
  Warehouse,
} from 'lucide-react';
import { formatZAR, cn } from '@/lib/utils';
import { useBodyScrollLock } from '@/lib/use-body-scroll-lock';
import ImagePicker from '@/components/admin/ImagePicker';
import ImageLightbox from '@/components/ImageLightbox';
import ProductSheetActions from '@/components/admin/ProductSheetActions';
import type { StoreSettings } from '@/lib/store-settings';
import { useShop } from '@/context/ShopContext';
import { findSubcategory, subcategoriesFor } from '@/data/subcategories';

function useAdminFetch<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(url));

  const reload = useCallback(async () => {
    if (!url) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(url, { credentials: 'include' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
      setData(json as T);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Request failed');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}

export function AdminDashboardPanel() {
  const { data, error, loading, reload } = useAdminFetch<{
    metrics: Record<string, number>;
    lowStockProducts: Array<{
      id: string;
      name: string;
      sku: string | null;
      totalStock: number;
      lowStockThreshold: number;
    }>;
    recentOrders: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      totalAmount: number;
      paymentStatus: string;
      fulfillmentStatus: string;
      createdAt: string;
    }>;
    attentionOrders?: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      totalAmount: number;
      reason: string;
    }>;
  }>('/api/admin/dashboard');

  if (loading) {
    return <p className="text-sm text-driftwood-500">Loading dashboard…</p>;
  }
  if (error) {
    return (
      <div className="p-4 rounded-xl bg-terracotta-50 text-terracotta-800 text-sm flex items-center gap-2">
        <AlertCircle className="w-4 h-4" />
        {error}
        <button type="button" onClick={reload} className="underline ml-auto">
          Retry
        </button>
      </div>
    );
  }

  const m = data?.metrics || {};
  const cards = [
    { label: 'Revenue (paid)', value: formatZAR(m.revenueTotal || 0), icon: TrendingUp },
    { label: 'This month', value: formatZAR(m.revenueMonth || 0), icon: TrendingUp },
    { label: 'Orders', value: String(m.orderCount || 0), icon: ShoppingBag },
    { label: 'Pending payment', value: String(m.pendingPaymentCount || 0), icon: AlertCircle },
    { label: 'Fulfilment queue', value: String(m.fulfillmentQueueCount || 0), icon: Package },
    { label: 'Low stock', value: String(m.lowStockCount || 0), icon: Warehouse },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl font-bold text-driftwood-950">Store overview</h2>
        <button
          type="button"
          onClick={reload}
          className="text-xs font-semibold text-coastal-800 inline-flex items-center gap-1"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>
      {(data?.attentionOrders?.length ?? 0) > 0 && (
        <div className="bg-terracotta-50 border border-terracotta-200 rounded-2xl p-4">
          <h3 className="font-semibold text-sm text-terracotta-900 mb-2 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> Orders that need attention
          </h3>
          <div className="space-y-1 text-xs">
            {data!.attentionOrders!.map((o) => (
              <div
                key={o.id}
                className="flex flex-wrap justify-between gap-2 py-1.5 border-b border-terracotta-100 last:border-0"
              >
                <span>
                  <span className="font-mono font-bold text-coastal-900">{o.orderNumber}</span>{' '}
                  · {o.customerName} · {formatZAR(o.totalAmount)}
                </span>
                <span className="font-semibold text-terracotta-800">{o.reason}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {cards.map((c) => (
          <div
            key={c.label}
            className="bg-white border border-sand-200 rounded-2xl p-4 shadow-soft"
          >
            <div className="flex items-center gap-2 text-driftwood-500 text-[11px] uppercase tracking-wide mb-1">
              <c.icon className="w-3.5 h-3.5" />
              {c.label}
            </div>
            <p className="font-serif text-xl font-bold text-driftwood-950">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-sand-200 rounded-2xl p-4">
          <h3 className="font-semibold text-sm text-driftwood-900 mb-3">Recent orders</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {(data?.recentOrders || []).map((o) => (
              <div
                key={o.id}
                className="flex justify-between gap-2 py-2 border-b border-sand-100 last:border-0"
              >
                <div>
                  <p className="font-mono font-bold text-coastal-900">{o.orderNumber}</p>
                  <p className="text-driftwood-500">{o.customerName}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatZAR(o.totalAmount)}</p>
                  <p className="text-driftwood-500">
                    {o.paymentStatus} · {o.fulfillmentStatus}
                  </p>
                </div>
              </div>
            ))}
            {!data?.recentOrders?.length && (
              <p className="text-driftwood-500">No orders yet.</p>
            )}
          </div>
        </div>
        <div className="bg-white border border-sand-200 rounded-2xl p-4">
          <h3 className="font-semibold text-sm text-driftwood-900 mb-3">Low stock</h3>
          <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
            {(data?.lowStockProducts || []).map((p) => (
              <div
                key={p.id}
                className="flex justify-between py-2 border-b border-sand-100 last:border-0"
              >
                <span className="font-medium text-driftwood-900">{p.name}</span>
                <span className="text-terracotta-700 font-bold">{p.totalStock} left</span>
              </div>
            ))}
            {!data?.lowStockProducts?.length && (
              <p className="text-driftwood-500">No low-stock products.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

type AdminOptionDraft = {
  id?: string;
  type: 'size' | 'color' | 'finish';
  label: string;
  price: number;
  stock: number;
  image: string;
  active: boolean;
};

type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  price: number;
  originalPrice: number | null;
  totalStock: number;
  lowStockThreshold: number;
  isActive: boolean;
  isFeatured: boolean;
  isSale: boolean;
  isNewArrival: boolean;
  trackInventory: boolean;
  description: string;
  shortDescription: string | null;
  dimensions: string | null;
  materials: string | null;
  careInstructions: string | null;
  origin: string | null;
  categoryId: string;
  subcategory: string | null;
  subcategorySlug: string | null;
  images: string[];
  badges: string[];
  tags: string[];
  category?: { id: string; name: string; slug: string } | null;
  variants?: Array<{
    id: string;
    title: string;
    priceAdjustment: number;
    stockQuantity: number;
    isActive: boolean;
    attributes: unknown;
  }>;
  options?: AdminOptionDraft[];
};

const OPTION_TYPE_LABELS: Record<AdminOptionDraft['type'], string> = {
  size: 'Size',
  color: 'Colour',
  finish: 'Finish',
};

function attributeRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function optionsFromProduct(product: AdminProduct): AdminOptionDraft[] {
  const rank: Record<string, number> = { small: 0, medium: 1, large: 2 };
  return (product.variants || [])
    .map((variant) => {
      const attrs = attributeRecord(variant.attributes);
      const type =
        (['size', 'color', 'finish'] as const).find((key) => typeof attrs[key] === 'string') || 'size';
      const image =
        typeof attrs.image === 'string'
          ? attrs.image
          : Array.isArray(attrs.images) && typeof attrs.images[0] === 'string'
            ? attrs.images[0]
            : '';
      return {
        id: variant.id,
        type,
        label: typeof attrs[type] === 'string' ? attrs[type] : variant.title,
        price: Math.round((product.price + variant.priceAdjustment) * 100) / 100,
        stock: variant.stockQuantity,
        image,
        active: variant.isActive,
      };
    })
    .sort(
      (a, b) =>
        (rank[a.label.toLowerCase()] ?? 9) - (rank[b.label.toLowerCase()] ?? 9) ||
        a.label.localeCompare(b.label)
    );
}

export function AdminProductsPanel({ adminRole }: { adminRole?: string }) {
  const { data, error, loading, reload } = useAdminFetch<{ products: AdminProduct[] }>(
    '/api/admin/products'
  );
  const cats = useAdminFetch<{ categories: Array<{ id: string; name: string; slug: string }> }>(
    '/api/admin/categories'
  );
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Partial<AdminProduct> | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'visible' | 'hidden' | 'featured' | 'sale' | 'new'
  >('all');
  const [listZoom, setListZoom] = useState<{ images: string[]; alt: string } | null>(null);

  useBodyScrollLock(Boolean(editing));

  const categoryOptions = useMemo(
    () => cats.data?.categories || [],
    [cats.data?.categories]
  );

  // Keep categoryId valid once categories load (fixes blank controlled <select>)
  useEffect(() => {
    if (!editing || editing.id) return;
    if (editing.categoryId && categoryOptions.some((c) => c.id === editing.categoryId)) return;
    const firstId = categoryOptions[0]?.id;
    if (!firstId) return;
    setEditing((prev) => (prev ? { ...prev, categoryId: firstId } : prev));
  }, [editing?.id, editing?.categoryId, categoryOptions]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (data?.products || []).filter((p) => {
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.slug.includes(q);
      if (!matchesSearch) return false;
      if (statusFilter === 'visible') return p.isActive;
      if (statusFilter === 'hidden') return !p.isActive;
      if (statusFilter === 'featured') return p.isFeatured;
      if (statusFilter === 'sale') return p.isSale;
      if (statusFilter === 'new') return p.isNewArrival;
      return true;
    });
  }, [data?.products, search, statusFilter]);

  const listedSelected = filtered.filter((p) => selected.has(p.id));

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selected.has(p.id));

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        filtered.forEach((p) => next.delete(p.id));
      } else {
        filtered.forEach((p) => next.add(p.id));
      }
      return next;
    });
  };

  const runBulk = async (action: 'deactivate' | 'activate' | 'delete') => {
    const ids = filtered.filter((p) => selected.has(p.id)).map((p) => p.id);
    if (!ids.length) return;
    const labels = {
      deactivate: 'deactivate',
      activate: 're-activate',
      delete: 'permanently delete (order-linked items will only be hidden)',
    };
    if (!confirm(`${labels[action]} ${ids.length} selected product(s)?`)) return;
    setBulkBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/products/bulk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Bulk action failed');
      setMsg(
        `Bulk ${action}: deleted ${json.deleted || 0}, deactivated ${json.deactivated || 0}, activated ${json.activated || 0}`
      );
      setSelected(new Set());
      await reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Bulk action failed');
    } finally {
      setBulkBusy(false);
    }
  };

  const blank = (): Partial<AdminProduct> => ({
    name: '',
    slug: '',
    sku: '',
    price: 100,
    originalPrice: null,
    totalStock: 0,
    lowStockThreshold: 5,
    isActive: true,
    isFeatured: false,
    isSale: false,
    isNewArrival: false,
    trackInventory: true,
    description: 'Product description for Koekeloer catalogue.',
    shortDescription: '',
    dimensions: '',
    materials: '',
    careInstructions: '',
    origin: '',
    categoryId: categoryOptions[0]?.id || '',
    subcategory: '',
    subcategorySlug: '',
    images: ['/fb-images/606030198_24884683841210437_5271712182053158002_n.jpg'],
    badges: [],
    tags: [],
    options: [],
  });

  const openNewProduct = () => {
    setFormError(null);
    setMsg(null);
    if (!categoryOptions.length) {
      setMsg('Load or create at least one category before adding products.');
      return;
    }
    setEditing(blank());
  };

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setMsg(null);
    setFormError(null);
    try {
      const name = (editing.name || '').trim();
      const slug = (
        editing.slug ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      ).trim();
      const categoryId = (editing.categoryId || '').trim();
      const images = (editing.images || [])
        .map((u) => u.trim())
        .filter(Boolean)
        .filter((u) => !u.startsWith('data:'));
      const description = (editing.description || '').trim();

      if (name.length < 2) throw new Error('Enter a product name (at least 2 characters).');
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error('Slug must be lowercase letters/numbers with hyphens (e.g. teak-sideboard).');
      }
      if (!categoryId) throw new Error('Choose a category.');
      if (description.length < 10) {
        throw new Error('Description must be at least 10 characters.');
      }
      if (!images.length) {
        throw new Error(
          'Add at least one product image via Upload (pasted/temporary images cannot be saved).'
        );
      }
      const options = (editing.options || [])
        .map((option) => ({
          ...option,
          label: option.label.trim(),
          image: (option.image || '').trim(),
          price: Number(option.price),
          stock: Math.max(0, Math.round(Number(option.stock) || 0)),
          active: option.active !== false,
        }))
        .filter((option) => option.id || option.label || option.image);
      if (options.some((option) => !option.label)) {
        throw new Error('Every option needs a name.');
      }
      if (options.some((option) => !(option.price > 0))) {
        throw new Error('Every option needs a price above zero.');
      }
      if (options.some((option) => option.image.startsWith('data:'))) {
        throw new Error('Upload option photos. Pasted images cannot be saved.');
      }
      const optionNames = options.map((option) => option.label.toLowerCase());
      if (new Set(optionNames).size !== optionNames.length) {
        throw new Error('Option names must be different.');
      }
      const sellingPrices = options.filter((option) => option.active).map((option) => option.price);
      const price = sellingPrices.length ? Math.min(...sellingPrices) : Number(editing.price);
      if (!price || price <= 0) {
        throw new Error('Price must be greater than zero.');
      }

      const payload = {
        name,
        slug,
        sku: editing.sku?.trim() ? editing.sku.trim() : null,
        description,
        shortDescription: editing.shortDescription?.trim() || null,
        categoryId,
        subcategory: editing.subcategory?.trim() || null,
        subcategorySlug: editing.subcategorySlug?.trim() || null,
        price,
        originalPrice: editing.originalPrice ? Number(editing.originalPrice) : null,
        images,
        badges: editing.badges || [],
        tags: editing.tags || [],
        dimensions: editing.dimensions?.trim() || null,
        materials: editing.materials?.trim() || null,
        careInstructions: editing.careInstructions?.trim() || null,
        origin: editing.origin?.trim() || null,
        isActive: Boolean(editing.isActive),
        isFeatured: Boolean(editing.isFeatured),
        isSale: Boolean(editing.isSale),
        isNewArrival: Boolean(editing.isNewArrival),
        trackInventory: Boolean(editing.trackInventory),
        totalStock: Number(editing.totalStock || 0),
        lowStockThreshold: Number(editing.lowStockThreshold || 5),
        options: options.map((option) => ({
          ...(option.id ? { id: option.id } : {}),
          type: option.type,
          label: option.label,
          price: option.price,
          stock: option.stock,
          image: option.image,
          active: option.active,
        })),
      };

      const isNew = !editing.id;
      const res = await fetch(
        isNew ? '/api/admin/products' : `/api/admin/products/${editing.id}`,
        {
          method: isNew ? 'POST' : 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Save failed');

      if (isNew && payload.trackInventory && payload.totalStock > 0 && json.product?.id) {
        await fetch('/api/admin/inventory', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId: json.product.id,
            newQuantity: payload.totalStock,
            reason: 'Initial stock on product create',
          }),
        });
      }

      setMsg(isNew ? 'Product created' : 'Product saved');
      setEditing(null);
      setFormError(null);
      await reload();
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Save failed';
      setFormError(message);
      setMsg(message);
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (id: string) => {
    if (!confirm('Deactivate this product? Order history will be preserved.')) return;
    const res = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(json.error || 'Deactivate failed');
      return;
    }
    setMsg('Product deactivated');
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-coastal-200 bg-coastal-50 px-4 py-3 text-xs text-coastal-950 leading-relaxed">
        <p className="font-semibold mb-1">Same catalogue as the website</p>
        <p>
          <strong>Products</strong> and <strong>Inventory</strong> manage the live store database,
          not a separate draft list. Edit here and the public shop updates to match. Use checkboxes
          for bulk deactivate or delete. Export sheet downloads a CSV you can edit in Google Sheets,
          including one row per size. Import sheet shows a preview before anything is saved.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <h2 className="font-serif text-xl font-bold text-driftwood-950">Products (database)</h2>
        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search…"
            className="text-xs border border-sand-300 rounded-lg px-3 py-2"
          />
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'visible' | 'hidden' | 'featured' | 'sale' | 'new')
            }
            aria-label="Filter products"
            className="text-xs border border-sand-300 rounded-lg px-3 py-2 bg-white"
          >
            <option value="all">All products</option>
            <option value="visible">Visible</option>
            <option value="hidden">Hidden</option>
            <option value="featured">Featured</option>
            <option value="sale">On sale</option>
            <option value="new">New arrivals</option>
          </select>
          <ProductSheetActions
            onMessage={setMsg}
            onImported={reload}
          />
          <button
            type="button"
            onClick={openNewProduct}
            className="text-xs font-semibold bg-coastal-800 text-white px-3 py-2 rounded-lg"
          >
            New product
          </button>
        </div>
      </div>
      {listedSelected.length > 0 && adminRole !== 'STAFF' && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sand-300 bg-white px-3 py-2 text-xs">
          <span className="font-semibold text-driftwood-800">{listedSelected.length} selected</span>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void runBulk('deactivate')}
            className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 font-semibold disabled:opacity-50"
          >
            Deactivate
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void runBulk('activate')}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold disabled:opacity-50"
          >
            Activate
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => void runBulk('delete')}
            className="px-2.5 py-1.5 rounded-lg bg-terracotta-50 text-terracotta-800 border border-terracotta-200 font-semibold disabled:opacity-50"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto text-driftwood-500 hover:text-driftwood-800"
          >
            Clear selection
          </button>
        </div>
      )}
      {msg && <p className="text-xs text-coastal-800 bg-coastal-50 border border-coastal-100 rounded-lg px-3 py-2">{msg}</p>}
      {(error || cats.error) && (
        <p className="text-xs text-terracotta-700">{error || cats.error}</p>
      )}
      {loading ? (
        <p className="text-sm text-driftwood-500">Loading products…</p>
      ) : (
        <div className="bg-white border border-sand-200 rounded-2xl overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-sand-50 text-left text-driftwood-500">
              <tr>
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={toggleAllFiltered}
                    aria-label="Select all listed products"
                  />
                </th>
                <th className="p-3">Product</th>
                <th className="p-3">Price</th>
                <th className="p-3">Stock</th>
                <th className="p-3">Status</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-driftwood-500">
                    No products match this filter.
                  </td>
                </tr>
              )}
              {filtered.map((p) => (
                <tr key={p.id} className="border-t border-sand-100">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => toggleOne(p.id)}
                      aria-label={`Select ${p.name}`}
                    />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        disabled={!p.images?.[0]}
                        onClick={() =>
                          setListZoom({
                            images: (p.images || []).filter(Boolean),
                            alt: p.name,
                          })
                        }
                        className="w-12 h-12 shrink-0 rounded-lg overflow-hidden bg-sand-100 border border-sand-200 disabled:cursor-default"
                        aria-label={p.images?.[0] ? `Enlarge photo of ${p.name}` : `${p.name} has no photo`}
                      >
                        {p.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.images[0]} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-[9px] text-driftwood-400 px-1">No photo</span>
                        )}
                      </button>
                      <div>
                        <p className="font-semibold text-driftwood-950">{p.name}</p>
                        <p className="text-driftwood-500">{p.sku || p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3">
                    {formatZAR(p.price)}
                    {(p.variants || []).some((variant) => variant.isActive) ? (
                      <span className="block text-[10px] font-medium text-driftwood-500">
                        {(p.variants || []).filter((variant) => variant.isActive).length} options
                      </span>
                    ) : null}
                    {p.originalPrice ? (
                      <span className="block text-driftwood-400 line-through">
                        {formatZAR(p.originalPrice)}
                      </span>
                    ) : null}
                  </td>
                  <td className="p-3">{p.trackInventory ? p.totalStock : 'n/a'}</td>
                  <td className="p-3">
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full text-[10px] font-bold',
                        p.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-sand-100 text-driftwood-500'
                      )}
                    >
                      {p.isActive ? 'Visible' : 'Hidden'}
                    </span>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      className="text-coastal-800 font-semibold"
                      onClick={() => setEditing({ ...p, options: optionsFromProduct(p) })}
                    >
                      Edit
                    </button>
                    {adminRole !== 'STAFF' && p.isActive && (
                      <button
                        type="button"
                        className="text-terracotta-700 font-semibold"
                        onClick={() => deactivate(p.id)}
                      >
                        Deactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {listZoom && (
        <ImageLightbox
          images={listZoom.images}
          alt={listZoom.alt}
          onClose={() => setListZoom(null)}
        />
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center overflow-hidden p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[min(92dvh,92vh)] flex flex-col overflow-hidden my-auto shadow-2xl">
            <div className="px-6 pt-6 pb-3 border-b border-sand-100 shrink-0 flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">
                {editing.id ? 'Edit product' : 'New product'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="text-xs font-semibold text-driftwood-500 hover:text-driftwood-900"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto overscroll-contain flex-1 min-h-0 space-y-3">
            {formError && (
              <div className="rounded-lg border border-terracotta-200 bg-terracotta-50 px-3 py-2 text-xs text-terracotta-800 font-medium">
                {formError}
              </div>
            )}
            {!categoryOptions.length && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                No categories found. Create a category first, then add products.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span>Name</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                <span>Slug</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="auto-from-name"
                />
              </label>
              <label className="space-y-1">
                <span>SKU</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.sku || ''}
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                <span>Category</span>
                <select
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.categoryId || ''}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const nextSlug = categoryOptions.find((c) => c.id === nextId)?.slug || '';
                    const keep = findSubcategory(nextSlug, editing.subcategorySlug || '');
                    setEditing({
                      ...editing,
                      categoryId: nextId,
                      subcategory: keep?.name || '',
                      subcategorySlug: keep?.slug || '',
                    });
                  }}
                >
                  <option value="" disabled>
                    Select a category…
                  </option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span>Subcategory</span>
                <select
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.subcategorySlug || ''}
                  onChange={(e) => {
                    const slug = e.target.value;
                    const department = categoryOptions.find((c) => c.id === editing.categoryId)?.slug || '';
                    const match = findSubcategory(department, slug);
                    setEditing({
                      ...editing,
                      subcategorySlug: slug,
                      subcategory: match?.name || '',
                    });
                  }}
                >
                  <option value="">None</option>
                  {subcategoriesFor(categoryOptions.find((c) => c.id === editing.categoryId)?.slug || '').map((sub) => (
                    <option key={sub.slug} value={sub.slug}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span>{(editing.options || []).some((option) => option.active) ? 'From price (ZAR)' : 'Price (ZAR)'}</span>
                <input
                  type="number"
                  className="w-full border rounded-lg px-3 py-2 disabled:bg-sand-50"
                  value={
                    (editing.options || []).some((option) => option.active && option.price > 0)
                      ? Math.min(
                          ...(editing.options || [])
                            .filter((option) => option.active && option.price > 0)
                            .map((option) => Number(option.price))
                        )
                      : editing.price ?? 0
                  }
                  disabled={(editing.options || []).some((option) => option.active)}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                />
              </label>
              <label className="space-y-1">
                <span>Compare-at price</span>
                <input
                  type="number"
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.originalPrice ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      originalPrice: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                />
              </label>
              {!editing.id && (
                <label className="space-y-1">
                  <span>Initial stock</span>
                  <input
                    type="number"
                    className="w-full border rounded-lg px-3 py-2"
                    value={editing.totalStock ?? 0}
                    onChange={(e) =>
                      setEditing({ ...editing, totalStock: Number(e.target.value) })
                    }
                  />
                </label>
              )}
              <label className="space-y-1">
                <span>Low-stock threshold</span>
                <input
                  type="number"
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.lowStockThreshold ?? 5}
                  onChange={(e) =>
                    setEditing({ ...editing, lowStockThreshold: Number(e.target.value) })
                  }
                />
              </label>
            </div>
            <label className="block text-xs space-y-1">
              <span>Short description</span>
              <input
                className="w-full border rounded-lg px-3 py-2"
                value={editing.shortDescription || ''}
                onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
              />
            </label>
            <label className="block text-xs space-y-1">
              <span>Description</span>
              <textarea
                rows={4}
                className="w-full border rounded-lg px-3 py-2"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span>Dimensions</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.dimensions || ''}
                  placeholder="Height 42 cm, width 30 cm, depth 30 cm"
                  onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                <span>Materials</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.materials || ''}
                  onChange={(e) => setEditing({ ...editing, materials: e.target.value })}
                />
              </label>
              <label className="space-y-1">
                <span>Origin</span>
                <input
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.origin || ''}
                  onChange={(e) => setEditing({ ...editing, origin: e.target.value })}
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span>Care</span>
                <textarea
                  rows={2}
                  className="w-full border rounded-lg px-3 py-2"
                  value={editing.careInstructions || ''}
                  onChange={(e) => setEditing({ ...editing, careInstructions: e.target.value })}
                />
              </label>
            </div>
            <p className="text-[11px] text-driftwood-500">
              These appear on the product page under Specs and Care.
            </p>
            <div className="text-xs space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">Images</p>
                  <p className="text-[11px] text-driftwood-500 mt-0.5">
                    First photo is the main listing image. Add more for the gallery / hover view.
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-coastal-900 text-white text-[11px] font-semibold"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      images: [...(editing.images?.length ? editing.images : ['']), ''],
                    })
                  }
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add photo
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(editing.images?.length ? editing.images : ['']).map((img, index) => (
                  <div key={`product-image-${index}`}>
                    <ImagePicker
                      label={index === 0 ? 'Main photo' : `Photo ${index + 1}`}
                      value={img || ''}
                      aspectClassName="aspect-square max-h-48"
                      onChange={(url) => {
                        const images = [...(editing.images?.length ? editing.images : [''])];
                        images[index] = url;
                        setEditing({ ...editing, images });
                      }}
                    />
                    {(editing.images?.length || 0) > 1 && (
                      <button
                        type="button"
                        className="mt-2 w-full py-1.5 text-[11px] font-semibold text-terracotta-700 hover:bg-terracotta-50 rounded-lg border border-terracotta-200"
                        onClick={() => {
                          const images = [...(editing.images || [])];
                          images.splice(index, 1);
                          setEditing({
                            ...editing,
                            images: images.length > 0 ? images : [''],
                          });
                        }}
                      >
                        Remove this photo
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="text-xs space-y-3 rounded-xl border border-sand-200 p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">Options</p>
                  <p className="text-[11px] text-driftwood-500 mt-0.5">
                    Add sizes, colours, or finishes. Each option has its own price, stock, and photo.
                    The listing price is the lowest available option.
                  </p>
                </div>
                <button
                  type="button"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-coastal-900 text-white text-[11px] font-semibold"
                  onClick={() => {
                    const current = editing.options || [];
                    const type = current[0]?.type || 'size';
                    setEditing({
                      ...editing,
                      options: [
                        ...current,
                        {
                          type,
                          label: '',
                          price: Number(editing.price) || 0,
                          stock: 1,
                          image: '',
                          active: true,
                        },
                      ],
                    });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add option
                </button>
              </div>
              {(editing.options || []).length === 0 && (
                <p className="text-[11px] text-driftwood-500">No options yet. Customers see one price for this listing.</p>
              )}
              <div className="space-y-3">
                {(editing.options || []).map((option, index) => (
                  <div key={option.id || `new-option-${index}`} className="rounded-xl border border-sand-200 p-3 space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <label className="space-y-1">
                        <span>Type</span>
                        <select
                          className="w-full border rounded-lg px-2 py-2"
                          value={option.type}
                          onChange={(e) => {
                            const options = [...(editing.options || [])];
                            options[index] = { ...option, type: e.target.value as AdminOptionDraft['type'] };
                            setEditing({ ...editing, options });
                          }}
                        >
                          {(Object.keys(OPTION_TYPE_LABELS) as AdminOptionDraft['type'][]).map((type) => (
                            <option key={type} value={type}>
                              {OPTION_TYPE_LABELS[type]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-1">
                        <span>Name</span>
                        <input
                          className="w-full border rounded-lg px-2 py-2"
                          value={option.label}
                          placeholder="Small, Teal…"
                          onChange={(e) => {
                            const options = [...(editing.options || [])];
                            options[index] = { ...option, label: e.target.value };
                            setEditing({ ...editing, options });
                          }}
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Price (ZAR)</span>
                        <input
                          type="number"
                          className="w-full border rounded-lg px-2 py-2"
                          value={option.price}
                          onChange={(e) => {
                            const options = [...(editing.options || [])];
                            options[index] = { ...option, price: Number(e.target.value) };
                            setEditing({ ...editing, options });
                          }}
                        />
                      </label>
                      <label className="space-y-1">
                        <span>Stock</span>
                        <input
                          type="number"
                          min={0}
                          className="w-full border rounded-lg px-2 py-2"
                          value={option.stock}
                          onChange={(e) => {
                            const options = [...(editing.options || [])];
                            options[index] = { ...option, stock: Number(e.target.value) };
                            setEditing({ ...editing, options });
                          }}
                        />
                      </label>
                    </div>
                    <ImagePicker
                      label={`${option.label || 'Option'} photo`}
                      value={option.image}
                      aspectClassName="aspect-square max-h-40"
                      onChange={(url) => {
                        const options = [...(editing.options || [])];
                        options[index] = { ...option, image: url };
                        setEditing({ ...editing, options });
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={option.active}
                          onChange={(e) => {
                            const options = [...(editing.options || [])];
                            options[index] = { ...option, active: e.target.checked };
                            setEditing({ ...editing, options });
                          }}
                        />
                        Available to buy
                      </label>
                      <button
                        type="button"
                        className="text-[11px] font-semibold text-terracotta-700"
                        onClick={() => {
                          const options = [...(editing.options || [])];
                          options.splice(index, 1);
                          setEditing({ ...editing, options });
                        }}
                      >
                        Remove option
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              {(
                [
                  ['isActive', 'Visible in store'],
                  ['isFeatured', 'Featured'],
                  ['isSale', 'On sale'],
                  ['isNewArrival', 'New arrival'],
                  ['trackInventory', 'Track stock'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={Boolean(editing[key])}
                    onChange={(e) => setEditing({ ...editing, [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>
            {editing.id && !(editing.options || []).length && (
              <p className="text-[11px] text-driftwood-500">
                Stock is {editing.totalStock}. Change stock under Inventory (audited).
              </p>
            )}
            {(editing.options || []).length > 0 && (
              <p className="text-[11px] text-driftwood-500">
                Option stock is saved with this listing. The shop total is the sum of the available options.
              </p>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                className="px-4 py-2 rounded-lg border text-xs"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={save}
                className="px-4 py-2 rounded-lg bg-coastal-800 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save'}
              </button>
            </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminInventoryPanel() {
  const { data, error, loading, reload } = useAdminFetch<{
    products: Array<{
      id: string;
      name: string;
      sku: string | null;
      totalStock: number;
      lowStockThreshold: number;
      isActive: boolean;
    }>;
    adjustments: Array<{
      id: string;
      previousQuantity: number;
      newQuantity: number;
      quantityChanged: number;
      reason: string;
      createdAt: string;
      product?: { name: string } | null;
    }>;
  }>('/api/admin/inventory');

  const [productId, setProductId] = useState('');
  const [newQuantity, setNewQuantity] = useState(0);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!productId && data?.products?.[0]?.id) {
      setProductId(data.products[0].id);
      setNewQuantity(data.products[0].totalStock);
    }
  }, [data, productId]);

  const adjust = async () => {
    setMsg(null);
    const res = await fetch('/api/admin/inventory', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, newQuantity: Number(newQuantity), reason }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(json.error || 'Adjustment failed');
      return;
    }
    setMsg('Stock updated');
    setReason('');
    await reload();
  };

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-xl font-bold text-driftwood-950">Inventory</h2>
      {error && <p className="text-xs text-terracotta-700">{error}</p>}
      {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      <div className="bg-white border border-sand-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1 sm:col-span-2">
          <span>Product</span>
          <select
            className="w-full border rounded-lg px-3 py-2"
            value={productId}
            onChange={(e) => {
              setProductId(e.target.value);
              const p = data?.products.find((x) => x.id === e.target.value);
              if (p) setNewQuantity(p.totalStock);
            }}
          >
            {(data?.products || []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.totalStock})
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span>New quantity</span>
          <input
            type="number"
            className="w-full border rounded-lg px-3 py-2"
            value={newQuantity}
            onChange={(e) => setNewQuantity(Number(e.target.value))}
          />
        </label>
        <label className="space-y-1">
          <span>Reason</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Stock take / received / damaged"
          />
        </label>
        <button
          type="button"
          onClick={adjust}
          disabled={!reason.trim() || !productId}
          className="sm:col-span-4 bg-coastal-800 text-white rounded-lg py-2 font-semibold disabled:opacity-50"
        >
          Record stock adjustment
        </button>
      </div>

      <div className="bg-white border border-sand-200 rounded-2xl p-4">
        <h3 className="text-sm font-semibold mb-2">Adjustment history</h3>
        {loading ? (
          <p className="text-xs text-driftwood-500">Loading…</p>
        ) : (
          <div className="space-y-2 text-xs max-h-80 overflow-y-auto">
            {(data?.adjustments || []).map((a) => (
              <div key={a.id} className="flex justify-between border-b border-sand-100 py-2">
                <div>
                  <p className="font-medium">{a.product?.name || 'Product'}</p>
                  <p className="text-driftwood-500">{a.reason}</p>
                </div>
                <div className="text-right">
                  <p>
                    {a.previousQuantity} → <strong>{a.newQuantity}</strong> (
                    {a.quantityChanged >= 0 ? '+' : ''}
                    {a.quantityChanged})
                  </p>
                  <p className="text-driftwood-400">
                    {new Date(a.createdAt).toLocaleString('en-ZA')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminPromotionsPanel() {
  const { data, error, loading, reload } = useAdminFetch<{
    promotions: Array<{
      id: string;
      code: string;
      type: 'PERCENTAGE' | 'FIXED_AMOUNT';
      value: number;
      minOrderAmount: number;
      maxUses: number | null;
      usedCount: number;
      isActive: boolean;
      startDate: string | null;
      endDate: string | null;
      description: string | null;
    }>;
  }>('/api/admin/promotions');

  const [form, setForm] = useState({
    code: '',
    type: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED_AMOUNT',
    value: 10,
    minOrderAmount: 0,
    maxUses: '',
    startDate: '',
    endDate: '',
    description: '',
    isActive: true,
  });
  const [msg, setMsg] = useState<string | null>(null);

  const create = async () => {
    setMsg(null);
    const res = await fetch('/api/admin/promotions', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: form.code,
        type: form.type,
        value: Number(form.value),
        minOrderAmount: Number(form.minOrderAmount),
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
        endDate: form.endDate ? new Date(form.endDate).toISOString() : null,
        description: form.description || null,
        isActive: form.isActive,
        eligibleProductIds: [],
        eligibleCategoryIds: [],
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(json.error || 'Create failed');
      return;
    }
    setMsg('Promotion created');
    setForm({ ...form, code: '' });
    await reload();
  };

  const toggle = async (id: string, isActive: boolean) => {
    const res = await fetch(`/api/admin/promotions/${id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setMsg(json.error || 'Update failed');
      return;
    }
    await reload();
  };

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-xl font-bold text-driftwood-950 flex items-center gap-2">
        <Tag className="w-5 h-5" /> Promotions
      </h2>
      <p className="text-xs text-driftwood-500">
        Codes are validated server-side at checkout. Never trust client discount amounts.
      </p>
      {error && <p className="text-xs text-terracotta-700">{error}</p>}
      {msg && <p className="text-xs text-coastal-800">{msg}</p>}

      <div className="bg-white border border-sand-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          placeholder="CODE"
          className="border rounded-lg px-3 py-2 font-mono"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
        />
        <select
          className="border rounded-lg px-3 py-2"
          value={form.type}
          onChange={(e) =>
            setForm({ ...form, type: e.target.value as 'PERCENTAGE' | 'FIXED_AMOUNT' })
          }
        >
          <option value="PERCENTAGE">Percentage</option>
          <option value="FIXED_AMOUNT">Fixed amount</option>
        </select>
        <input
          type="number"
          className="border rounded-lg px-3 py-2"
          value={form.value}
          onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
        />
        <input
          type="number"
          placeholder="Min order"
          className="border rounded-lg px-3 py-2"
          value={form.minOrderAmount}
          onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
        />
        <input
          type="number"
          placeholder="Max uses"
          className="border rounded-lg px-3 py-2"
          value={form.maxUses}
          onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
        />
        <input
          type="datetime-local"
          className="border rounded-lg px-3 py-2"
          value={form.startDate}
          onChange={(e) => setForm({ ...form, startDate: e.target.value })}
        />
        <input
          type="datetime-local"
          className="border rounded-lg px-3 py-2"
          value={form.endDate}
          onChange={(e) => setForm({ ...form, endDate: e.target.value })}
        />
        <input
          placeholder="Description"
          className="border rounded-lg px-3 py-2 sm:col-span-2"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <button
          type="button"
          onClick={create}
          className="bg-coastal-800 text-white rounded-lg font-semibold"
        >
          Create promotion
        </button>
      </div>

      <div className="bg-white border border-sand-200 rounded-2xl overflow-hidden">
        {loading ? (
          <p className="p-4 text-xs">Loading…</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-sand-50 text-left">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Value</th>
                <th className="p-3">Usage</th>
                <th className="p-3">Active</th>
              </tr>
            </thead>
            <tbody>
              {(data?.promotions || []).map((p) => (
                <tr key={p.id} className="border-t border-sand-100">
                  <td className="p-3 font-mono font-bold">{p.code}</td>
                  <td className="p-3">
                    {p.type === 'PERCENTAGE' ? `${p.value}%` : formatZAR(p.value)}
                  </td>
                  <td className="p-3">
                    {p.usedCount}
                    {p.maxUses != null ? ` / ${p.maxUses}` : ''}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggle(p.id, !p.isActive)}
                      className={cn(
                        'px-2 py-1 rounded-full text-[10px] font-bold',
                        p.isActive ? 'bg-emerald-50 text-emerald-800' : 'bg-sand-100 text-driftwood-500'
                      )}
                    >
                      {p.isActive ? 'Active' : 'Off'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminOrdersPanel({ adminRole }: { adminRole?: string }) {
  const { data, error, loading, reload } = useAdminFetch<{
    orders: Array<{
      id: string;
      orderNumber: string;
      customerName: string;
      customerEmail: string;
      customerPhone: string;
      totalAmount: number;
      subtotal: number;
      discountAmount: number;
      shippingAmount: number;
      paymentStatus: string;
      fulfillmentStatus: string;
      trackingNumber: string | null;
      courierName: string | null;
      createdAt: string;
      paidAt: string | null;
      items: Array<{
        productNameSnapshot: string;
        quantity: number;
        unitPriceSnapshot: number;
        totalPriceSnapshot: number;
      }>;
    }>;
  }>('/api/orders?scope=admin');

  const [msg, setMsg] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const patch = async (id: string, body: Record<string, unknown>) => {
    setMsg(null);
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMsg(json.error || 'Update failed');
      return;
    }
    setMsg('Order updated');
    await reload();
  };

  const selectedOrder = data?.orders.find((o) => o.id === selected);

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="font-serif text-xl font-bold text-driftwood-950">Orders</h2>
        <button type="button" onClick={reload} className="text-xs font-semibold text-coastal-800">
          Refresh
        </button>
      </div>
      {error && <p className="text-xs text-terracotta-700">{error}</p>}
      {msg && <p className="text-xs text-emerald-700">{msg}</p>}
      {loading ? (
        <p className="text-sm text-driftwood-500">Loading orders…</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-sand-200 rounded-2xl max-h-[70vh] overflow-y-auto">
            {(data?.orders || []).map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSelected(o.id)}
                className={cn(
                  'w-full text-left p-4 border-b border-sand-100 text-xs hover:bg-sand-50',
                  selected === o.id && 'bg-coastal-50'
                )}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-mono font-bold text-coastal-900">{o.orderNumber}</span>
                  <span className="font-semibold">{formatZAR(o.totalAmount)}</span>
                </div>
                <p className="text-driftwood-600 mt-1">
                  {o.customerName} · {o.paymentStatus} · {o.fulfillmentStatus}
                </p>
              </button>
            ))}
            {!data?.orders?.length && (
              <p className="p-4 text-xs text-driftwood-500">No orders yet.</p>
            )}
          </div>

          <div className="bg-white border border-sand-200 rounded-2xl p-4 text-xs space-y-3">
            {!selectedOrder ? (
              <p className="text-driftwood-500">Select an order to view details.</p>
            ) : (
              <>
                <h3 className="font-serif text-lg font-bold">{selectedOrder.orderNumber}</h3>
                <p>
                  {selectedOrder.customerName}
                  <br />
                  {selectedOrder.customerEmail}
                  <br />
                  {selectedOrder.customerPhone}
                </p>
                <p className="text-driftwood-500">
                  Created {new Date(selectedOrder.createdAt).toLocaleString('en-ZA')}
                  {selectedOrder.paidAt
                    ? ` · Paid ${new Date(selectedOrder.paidAt).toLocaleString('en-ZA')}`
                    : ''}
                </p>
                <div className="space-y-1 border-t border-sand-100 pt-2">
                  {selectedOrder.items.map((item, i) => (
                    <div key={i} className="flex justify-between">
                      <span>
                        {item.productNameSnapshot} × {item.quantity}
                      </span>
                      <span>{formatZAR(item.totalPriceSnapshot)}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-sand-100 pt-2 space-y-1">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatZAR(selectedOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatZAR(selectedOrder.discountAmount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery</span>
                    <span>{formatZAR(selectedOrder.shippingAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>{formatZAR(selectedOrder.totalAmount)}</span>
                  </div>
                </div>
                <p className="text-[11px] text-driftwood-500">
                  Line items are purchase snapshots and cannot be edited.
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedOrder.paymentStatus === 'PENDING' && adminRole !== 'STAFF' && (
                    <button
                      type="button"
                      className="px-3 py-1.5 bg-emerald-700 text-white rounded-lg"
                      onClick={() => {
                        const note = window.prompt(
                          'Manual mark-paid bypasses PayFast. Describe how payment was verified offline (min 12 chars):'
                        );
                        if (!note || note.trim().length < 12) return;
                        if (
                          !window.confirm(
                            'Confirm offline payment verification? Prefer waiting for PayFast ITN for online checkouts.'
                          )
                        ) {
                          return;
                        }
                        patch(selectedOrder.id, {
                          paymentStatus: 'PAID',
                          confirmManualPayment: true,
                          manualPaymentNote: note.trim(),
                        });
                      }}
                    >
                      Mark paid (manual)
                    </button>
                  )}
                  {selectedOrder.paymentStatus === 'PENDING' && (
                    <button
                      type="button"
                      className="px-3 py-1.5 bg-sand-200 rounded-lg"
                      onClick={() =>
                        patch(selectedOrder.id, {
                          paymentStatus: 'FAILED',
                          fulfillmentStatus: 'CANCELLED',
                        })
                      }
                    >
                      Cancel unpaid
                    </button>
                  )}
                  {adminRole !== 'STAFF' && selectedOrder.paymentStatus === 'PAID' && (
                    <button
                      type="button"
                      className="px-3 py-1.5 bg-terracotta-700 text-white rounded-lg"
                      onClick={() => {
                        const note = window.prompt(
                          'This only records the refund. Refund the money in the PayFast dashboard first, then enter the PayFast refund reference (min 6 chars):'
                        );
                        if (!note || note.trim().length < 6) return;
                        const shipped = ['SHIPPED', 'DELIVERED'].includes(
                          selectedOrder.fulfillmentStatus
                        );
                        const restockItems = window.confirm(
                          shipped
                            ? 'This order was shipped. Did the items come back to the shop?\n\nOK = put them back in stock. Cancel = leave stock as it is.'
                            : 'Put the items back in stock?\n\nOK = restock. Cancel = leave stock as it is.'
                        );
                        patch(selectedOrder.id, {
                          paymentStatus: 'REFUNDED',
                          refundNote: note.trim(),
                          restockItems,
                        });
                      }}
                    >
                      Record full refund
                    </button>
                  )}
                </div>
                <label className="block space-y-1">
                  <span>Fulfilment</span>
                  <select
                    className="w-full border rounded-lg px-3 py-2"
                    value={selectedOrder.fulfillmentStatus}
                    onChange={(e) =>
                      patch(selectedOrder.id, { fulfillmentStatus: e.target.value })
                    }
                  >
                    {[
                      'UNFULFILLED',
                      'PROCESSING',
                      'PACKED',
                      'READY_FOR_PICKUP',
                      'SHIPPED',
                      'DELIVERED',
                      'CANCELLED',
                      'RETURNED',
                    ].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    placeholder="Tracking number"
                    className="border rounded-lg px-3 py-2"
                    defaultValue={selectedOrder.trackingNumber || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (selectedOrder.trackingNumber || '')) {
                        patch(selectedOrder.id, { trackingNumber: e.target.value });
                      }
                    }}
                  />
                  <input
                    placeholder="Courier name"
                    className="border rounded-lg px-3 py-2"
                    defaultValue={selectedOrder.courierName || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (selectedOrder.courierName || '')) {
                        patch(selectedOrder.id, { courierName: e.target.value });
                      }
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type PaymentSetup = {
  note: string;
  deployment: string;
  liveBlockReason: string | null;
  payfast: {
    configured: boolean;
    sandbox: boolean;
    passphraseSet: boolean;
    liveBlocked: boolean;
    missing: string[];
  };
  ozow: {
    configured: boolean;
    staging: boolean;
    webhookSecretSet: boolean;
    liveBlocked: boolean;
    missing: string[];
  };
  snapscan: { configured: boolean; webhookAuthSet: boolean; liveBlocked: boolean; missing: string[] };
};

function PaymentSetupStatus() {
  const { data, error, loading } = useAdminFetch<PaymentSetup>('/api/admin/payments/status');

  return (
    <div className="bg-white border border-sand-200 rounded-2xl p-4 space-y-3 text-xs">
      <h3 className="font-semibold text-sm text-driftwood-950">Payment providers</h3>
      <p className="text-driftwood-600 leading-relaxed">
        PayFast, Ozow, and SnapScan keys stay in the server environment (Vercel → Settings →
        Environment Variables). They are not saved in this form, so a saved admin page cannot leak
        merchant secrets.
      </p>
      {loading && <p className="text-driftwood-500">Checking which providers are configured…</p>}
      {error && <p className="text-terracotta-700">{error}</p>}
      {data && (
        <ul className="space-y-2">
          <li className="text-driftwood-600">
            Deployment: <strong>{data.deployment}</strong>
          </li>
          <li>
            <strong>PayFast:</strong>{' '}
            {data.payfast.configured
              ? `ready (${data.payfast.sandbox ? 'sandbox' : 'live'})`
              : 'not configured'}
            {data.payfast.missing.length > 0 && `. Missing ${data.payfast.missing.join(', ')}`}
            {data.payfast.liveBlocked && `. ${data.liveBlockReason}`}
            {data.payfast.configured && !data.payfast.passphraseSet && '. Passphrase not set'}
          </li>
          <li>
            <strong>Ozow:</strong>{' '}
            {data.ozow.configured
              ? `ready (${data.ozow.staging ? 'staging' : 'live'})`
              : 'not configured'}
            {data.ozow.missing.length > 0 && `. Missing ${data.ozow.missing.join(', ')}`}
            {data.ozow.liveBlocked && `. ${data.liveBlockReason}`}
            {data.ozow.configured && !data.ozow.webhookSecretSet && '. Webhook secret not set'}
          </li>
          <li>
            <strong>SnapScan:</strong> {data.snapscan.configured ? 'ready (live)' : 'not configured'}
            {data.snapscan.missing.length > 0 && `. Missing ${data.snapscan.missing.join(', ')}`}
            {data.snapscan.liveBlocked && `. ${data.liveBlockReason}`}
            {data.snapscan.configured && !data.snapscan.webhookAuthSet && '. Webhook auth key not set'}
          </li>
        </ul>
      )}
    </div>
  );
}

export function AdminSettingsPanel() {
  const { data, error, loading, reload } = useAdminFetch<{ settings: StoreSettings }>(
    '/api/admin/settings'
  );
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.settings) setSettings(data.settings);
  }, [data]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setMsg(json.error || 'Save failed');
      return;
    }
    setSettings(json.settings);
    setMsg('Settings saved. The storefront will use these values.');
    await reload();
  };

  if (loading && !settings) return <p className="text-sm text-driftwood-500">Loading settings…</p>;
  if (error && !settings) return <p className="text-xs text-terracotta-700">{error}</p>;
  if (!settings) return null;

  const primary = settings.stores[0];

  return (
    <div className="space-y-4">
      <h2 className="font-serif text-xl font-bold text-driftwood-950">Store settings</h2>
      {msg && (
        <p className="text-xs text-coastal-800 bg-coastal-50 border border-coastal-100 rounded-lg px-3 py-2 flex items-center gap-1">
          <Check className="w-3.5 h-3.5" /> {msg}
        </p>
      )}
      <div className="bg-white border border-sand-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <label className="space-y-1">
          <span>Contact email</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.contact.email}
            onChange={(e) =>
              setSettings({ ...settings, contact: { ...settings.contact, email: e.target.value } })
            }
          />
        </label>
        <label className="space-y-1">
          <span>Phone</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.contact.phone}
            onChange={(e) =>
              setSettings({ ...settings, contact: { ...settings.contact, phone: e.target.value } })
            }
          />
        </label>
        <label className="space-y-1">
          <span>WhatsApp number</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.contact.whatsapp}
            placeholder="27787030250"
            onChange={(e) =>
              setSettings({
                ...settings,
                contact: { ...settings.contact, whatsapp: e.target.value },
              })
            }
          />
          <span className="block text-[11px] text-driftwood-500">
            Country code and number only, no spaces. Example: 27787030250
          </span>
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span>Facebook page URL</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.social?.facebook || ''}
            placeholder="https://www.facebook.com/your-page"
            onChange={(e) =>
              setSettings({
                ...settings,
                social: { ...settings.social, facebook: e.target.value },
              })
            }
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span>Instagram profile URL</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.social?.instagram || ''}
            placeholder="https://www.instagram.com/your-handle"
            onChange={(e) =>
              setSettings({
                ...settings,
                social: { ...settings.social, instagram: e.target.value },
              })
            }
          />
          <span className="block text-[11px] text-driftwood-500">
            Leave blank to hide the Instagram button until you have the real profile link.
          </span>
        </label>
        <label className="space-y-1">
          <span>Standard courier fee</span>
          <input
            type="number"
            className="w-full border rounded-lg px-3 py-2"
            value={settings.delivery.courierStandardFee}
            onChange={(e) =>
              setSettings({
                ...settings,
                delivery: {
                  ...settings.delivery,
                  courierStandardFee: Number(e.target.value),
                },
              })
            }
          />
        </label>
        <label className="space-y-1">
          <span>Express courier fee</span>
          <input
            type="number"
            className="w-full border rounded-lg px-3 py-2"
            value={settings.delivery.courierExpressFee}
            onChange={(e) =>
              setSettings({
                ...settings,
                delivery: {
                  ...settings.delivery,
                  courierExpressFee: Number(e.target.value),
                },
              })
            }
          />
        </label>
        <label className="space-y-1">
          <span>Free delivery threshold (0 = off)</span>
          <input
            type="number"
            className="w-full border rounded-lg px-3 py-2"
            value={settings.delivery.freeDeliveryThreshold}
            onChange={(e) =>
              setSettings({
                ...settings,
                delivery: {
                  ...settings.delivery,
                  freeDeliveryThreshold: Number(e.target.value),
                },
              })
            }
          />
        </label>
        <label className="space-y-1 sm:col-span-2">
          <span>Collection note</span>
          <input
            className="w-full border rounded-lg px-3 py-2"
            value={settings.delivery.collectionNote}
            onChange={(e) =>
              setSettings({
                ...settings,
                delivery: { ...settings.delivery, collectionNote: e.target.value },
              })
            }
          />
        </label>
      </div>

      {primary && (
        <div className="bg-white border border-sand-200 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <h3 className="sm:col-span-2 font-semibold text-sm">Primary store hours ({primary.town})</h3>
          {(['weekdays', 'saturday', 'sunday', 'publicHolidays'] as const).map((key) => (
            <label key={key} className="space-y-1">
              <span className="capitalize">{key}</span>
              <input
                className="w-full border rounded-lg px-3 py-2"
                value={primary.hours[key]}
                onChange={(e) => {
                  const stores = [...settings.stores];
                  stores[0] = {
                    ...stores[0],
                    hours: { ...stores[0].hours, [key]: e.target.value },
                  };
                  setSettings({ ...settings, stores });
                }}
              />
            </label>
          ))}
          <label className="space-y-1 sm:col-span-2">
            <span>Address</span>
            <input
              className="w-full border rounded-lg px-3 py-2"
              value={primary.address}
              onChange={(e) => {
                const stores = [...settings.stores];
                stores[0] = { ...stores[0], address: e.target.value };
                setSettings({ ...settings, stores });
              }}
            />
          </label>
        </div>
      )}

      <PaymentSetupStatus />

      <button
        type="button"
        disabled={saving}
        onClick={save}
        className="bg-coastal-800 text-white text-xs font-semibold px-5 py-2.5 rounded-xl inline-flex items-center gap-1"
      >
        <Save className="w-3.5 h-3.5" />
        {saving ? 'Saving…' : 'Save store settings'}
      </button>
    </div>
  );
}

type AdminCategory = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  _count?: { products: number };
};

export function AdminCategoriesPanel() {
  const { reloadCategories } = useShop();
  const { data, error, loading, reload } = useAdminFetch<{ categories: AdminCategory[] }>(
    '/api/admin/categories'
  );
  const [editing, setEditing] = useState<Partial<AdminCategory> | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useBodyScrollLock(Boolean(editing));

  const blank = (): Partial<AdminCategory> => ({
    name: '',
    slug: '',
    description: '',
    image: '',
    isActive: true,
    sortOrder: (data?.categories?.length || 0) + 1,
  });

  const save = async () => {
    if (!editing) return;
    setSaving(true);
    setMsg(null);
    setFormError(null);
    try {
      const name = (editing.name || '').trim();
      const slug = (
        editing.slug ||
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      ).trim();
      const image = (editing.image || '').trim();
      if (name.length < 2) throw new Error('Enter a category name (at least 2 characters).');
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        throw new Error('Slug must be lowercase letters/numbers with hyphens.');
      }
      if (image.startsWith('data:')) {
        throw new Error('Upload the category image (temporary pasted images cannot be saved).');
      }

      const payload = {
        name,
        slug,
        description: (editing.description || '').trim() || null,
        image: image || null,
        isActive: editing.isActive !== false,
        sortOrder: Number(editing.sortOrder || 0),
      };

      const res = await fetch(
        editing.id ? `/api/admin/categories/${editing.id}` : '/api/admin/categories',
        {
          method: editing.id ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to save category');

      setMsg(editing.id ? `Updated “${name}”` : `Created “${name}”`);
      setEditing(null);
      await reload();
      await reloadCategories();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const deactivate = async (cat: AdminCategory) => {
    if (!confirm(`Deactivate category “${cat.name}”? It will hide from the store.`)) return;
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Failed to deactivate');
      setMsg(`Deactivated “${cat.name}”`);
      await reload();
      await reloadCategories();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Deactivate failed');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl p-4 shadow-soft border border-sand-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-driftwood-950">
            Store Departments & Categories
          </h3>
          <p className="text-xs text-driftwood-500">
            Images and details save to the live catalogue (same database as the shop).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => reload()}
            className="px-3 py-2 rounded-xl border text-xs inline-flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setEditing(blank());
            }}
            className="px-4 py-2 bg-coastal-800 hover:bg-coastal-900 text-white text-xs font-bold rounded-xl inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add category
          </button>
        </div>
      </div>

      {msg && (
        <p className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl px-3 py-2 flex items-center gap-2">
          <Check className="w-3.5 h-3.5" />
          {msg}
        </p>
      )}
      {error && (
        <p className="text-xs bg-red-50 text-red-700 border border-red-200 rounded-xl px-3 py-2 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5" />
          {error}
        </p>
      )}
      {loading && <p className="text-xs text-driftwood-500">Loading categories…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {(data?.categories || []).map((cat) => (
          <div
            key={cat.id}
            className="bg-white rounded-2xl overflow-hidden border border-sand-200 shadow-soft flex flex-col"
          >
            <div className="relative h-40 bg-sand-100 overflow-hidden">
              {cat.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-driftwood-400">
                  No image
                </div>
              )}
              <div className="absolute top-2 left-2 bg-driftwood-950/80 text-sand-100 text-[10px] font-bold px-2 py-0.5 rounded">
                {cat.slug}
              </div>
              {!cat.isActive && (
                <div className="absolute top-2 right-2 bg-terracotta-700 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                  Hidden
                </div>
              )}
            </div>
            <div className="p-3 space-y-2 flex-1 flex flex-col">
              <h4 className="font-serif text-sm font-bold text-driftwood-950">{cat.name}</h4>
              <p className="text-[11px] text-driftwood-600 line-clamp-2 flex-1">
                {cat.description || 'No description'}
              </p>
              <p className="text-[11px] text-driftwood-500">
                {cat._count?.products ?? 0} products
              </p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  className="flex-1 py-1.5 rounded-lg border text-[11px] font-semibold"
                  onClick={() => {
                    setFormError(null);
                    setEditing(cat);
                  }}
                >
                  Edit
                </button>
                {cat.isActive && (
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded-lg border border-terracotta-200 text-terracotta-700 text-[11px] font-semibold"
                    onClick={() => deactivate(cat)}
                  >
                    Hide
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-hidden bg-black/60 backdrop-blur-sm p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditing(null);
          }}
        >
          <div className="relative w-full max-w-lg max-h-[min(92dvh,92vh)] bg-white rounded-3xl shadow-2xl border border-sand-200 overflow-hidden flex flex-col">
            <div className="p-5 border-b border-sand-200 bg-sand-50 flex items-center justify-between shrink-0">
              <h3 className="font-serif text-lg font-bold text-driftwood-950">
                {editing.id ? `Edit: ${editing.name}` : 'Add category'}
              </h3>
              <button type="button" className="p-1.5" onClick={() => setEditing(null)}>
                ×
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs overflow-y-auto flex-1 min-h-0">
              {formError && (
                <p className="bg-red-50 text-red-700 border border-red-200 rounded-xl px-3 py-2 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {formError}
                </p>
              )}
              <label className="block space-y-1">
                <span className="font-semibold">Name *</span>
                <input
                  className="w-full border rounded-xl px-3 py-2"
                  value={editing.name || ''}
                  onChange={(e) => {
                    const name = e.target.value;
                    const next = { ...editing, name };
                    if (!editing.id) {
                      next.slug = name
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '');
                    }
                    setEditing(next);
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold">Slug *</span>
                <input
                  className="w-full border rounded-xl px-3 py-2"
                  value={editing.slug || ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      slug: e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, '-')
                        .replace(/^-|-$/g, ''),
                    })
                  }
                />
                <span className="text-[11px] text-driftwood-500">
                  Used in shop URLs (`/shop?category=…`). Avoid changing once products are linked.
                </span>
              </label>
              <ImagePicker
                label="Category image"
                value={editing.image || ''}
                onChange={(url) => setEditing({ ...editing, image: url })}
                aspectClassName="h-40"
              />
              <label className="block space-y-1">
                <span className="font-semibold">Description</span>
                <textarea
                  rows={3}
                  className="w-full border rounded-xl px-3 py-2"
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editing.isActive !== false}
                  onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                />
                Visible in store
              </label>
            </div>
            <div className="p-4 border-t flex justify-end gap-2 shrink-0">
              <button
                type="button"
                className="px-4 py-2 rounded-xl border text-xs"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={save}
                className="px-5 py-2 rounded-xl bg-coastal-800 text-white text-xs font-semibold inline-flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save to live site'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
