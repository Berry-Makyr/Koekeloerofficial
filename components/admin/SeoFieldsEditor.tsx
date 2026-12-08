'use client';

import React from 'react';
import { Search } from 'lucide-react';
import type { PageSeo } from '@/types';
import ImagePicker from '@/components/admin/ImagePicker';
import { cn } from '@/lib/utils';

type SeoFieldsEditorProps = {
  value: PageSeo;
  onChange: (next: PageSeo) => void;
  titlePlaceholder?: string;
  descriptionPlaceholder?: string;
  showNoIndex?: boolean;
  className?: string;
};

export default function SeoFieldsEditor({
  value,
  onChange,
  titlePlaceholder = 'Custom page title for Google',
  descriptionPlaceholder = '1–2 sentences for search results (about 150–160 characters)',
  showNoIndex = true,
  className,
}: SeoFieldsEditorProps) {
  const titleLen = (value.title || '').length;
  const descLen = (value.description || '').length;

  return (
    <div className={cn('space-y-4 rounded-2xl border border-sand-200 bg-sand-50/70 p-4 sm:p-5', className)}>
      <div className="flex items-start gap-2">
        <div className="p-2 rounded-xl bg-white border border-sand-200 text-coastal-800">
          <Search className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-driftwood-950">SEO & search listing</h4>
          <p className="text-[11px] text-driftwood-500 mt-0.5">
            Controls how this page appears in Google and social shares. Leave blank to use defaults.
          </p>
        </div>
      </div>

      <div>
        <div className="flex justify-between mb-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-driftwood-800">
            Meta title
          </label>
          <span className={cn('text-[10px]', titleLen > 60 ? 'text-terracotta-700' : 'text-driftwood-400')}>
            {titleLen}/60
          </span>
        </div>
        <input
          type="text"
          value={value.title || ''}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
          placeholder={titlePlaceholder}
          className="w-full bg-white border border-sand-300 rounded-xl px-3.5 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
        />
      </div>

      <div>
        <div className="flex justify-between mb-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-driftwood-800">
            Meta description
          </label>
          <span className={cn('text-[10px]', descLen > 160 ? 'text-terracotta-700' : 'text-driftwood-400')}>
            {descLen}/160
          </span>
        </div>
        <textarea
          rows={3}
          value={value.description || ''}
          onChange={(e) => onChange({ ...value, description: e.target.value })}
          placeholder={descriptionPlaceholder}
          className="w-full bg-white border border-sand-300 rounded-xl px-3.5 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
        />
      </div>

      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-driftwood-800 mb-1">
          Keywords (comma-separated)
        </label>
        <input
          type="text"
          value={value.keywords || ''}
          onChange={(e) => onChange({ ...value, keywords: e.target.value })}
          placeholder="coastal decor, Gansbaai, wooden furniture"
          className="w-full bg-white border border-sand-300 rounded-xl px-3.5 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
        />
      </div>

      <ImagePicker
        label="Social / Open Graph image"
        value={value.ogImage || ''}
        onChange={(url) => onChange({ ...value, ogImage: url })}
        aspectClassName="aspect-video max-h-40"
      />

      {showNoIndex && (
        <label className="flex items-center gap-2 p-3 bg-white rounded-xl border border-sand-200 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(value.noIndex)}
            onChange={(e) => onChange({ ...value, noIndex: e.target.checked })}
            className="accent-coastal-800"
          />
          <span className="text-xs font-semibold text-driftwood-800">
            Hide from search engines (noindex)
          </span>
        </label>
      )}

      {(value.title || value.description) && (
        <div className="rounded-xl border border-sand-200 bg-white p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-driftwood-400 mb-2">
            Google preview
          </p>
          <p className="text-sm text-[#1a0dab] font-medium line-clamp-1">
            {value.title || 'Page title'}
          </p>
          <p className="text-[11px] text-emerald-700 line-clamp-1 mt-0.5">
            koekeloerofficial.vercel.app
          </p>
          <p className="text-xs text-driftwood-600 mt-1 line-clamp-2">
            {value.description || 'Meta description preview…'}
          </p>
        </div>
      )}
    </div>
  );
}
