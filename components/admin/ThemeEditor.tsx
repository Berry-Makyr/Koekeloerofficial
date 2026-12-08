'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, RotateCcw, Save, Palette, Wand2, ArrowRight } from 'lucide-react';
import { useShop } from '@/context/ShopContext';
import {
  THEME_PRESETS,
  THEME_FONT_OPTIONS,
  defaultSiteTheme,
  mergeSiteTheme,
  applyThemeToDocument,
} from '@/lib/theme';
import type { SiteTheme } from '@/types';
import { cn } from '@/lib/utils';

const COLOR_FIELDS: {
  key: keyof SiteTheme;
  label: string;
  hint: string;
}[] = [
  { key: 'colorBackground', label: 'Page background', hint: 'Main page wash' },
  { key: 'colorSurface', label: 'Surface / cards', hint: 'Panels & cards' },
  { key: 'colorText', label: 'Body text', hint: 'Paragraphs & labels' },
  { key: 'colorMuted', label: 'Muted text', hint: 'Secondary copy' },
  { key: 'colorHeading', label: 'Headings', hint: 'Titles & display type' },
  { key: 'colorPrimary', label: 'Primary brand', hint: 'Buttons & links' },
  { key: 'colorPrimarySoft', label: 'Primary soft', hint: 'Chips & soft fills' },
  { key: 'colorAccent', label: 'Accent', hint: 'Highlights & sale' },
  { key: 'colorBorder', label: 'Borders', hint: 'Dividers & outlines' },
];

export default function ThemeEditor({
  onSaved,
}: {
  onSaved?: (message: string) => void;
}) {
  const { siteContent, updateSiteContent } = useShop();
  const [draft, setDraft] = useState<SiteTheme>(() =>
    mergeSiteTheme(siteContent.theme)
  );
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(mergeSiteTheme(siteContent.theme));
  }, [siteContent.theme]);

  // Live-preview colors/fonts in the admin iframe + page while editing
  useEffect(() => {
    applyThemeToDocument(draft);
  }, [draft]);

  const selectedPairId = useMemo(() => {
    const match = THEME_FONT_OPTIONS.find(
      (p) => p.display === draft.fontDisplay && p.body === draft.fontBody
    );
    return match?.id || 'custom';
  }, [draft.fontDisplay, draft.fontBody]);

  function setColor(key: keyof SiteTheme, value: string) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function saveTheme() {
    setSaving(true);
    setError(null);
    const merged = mergeSiteTheme(draft);
    try {
      const res = await fetch('/api/admin/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: merged }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save theme');
      }
      updateSiteContent({ theme: data.theme || merged });
      setSavedFlash(true);
      onSaved?.('Theme saved. Live for all visitors.');
      window.setTimeout(() => setSavedFlash(false), 2000);
    } catch (e: any) {
      setError(e.message || 'Failed to save theme');
    } finally {
      setSaving(false);
    }
  }

  function resetDefaults() {
    setDraft({ ...defaultSiteTheme });
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin/themes"
        className="flex items-center justify-between gap-3 rounded-2xl border border-coastal-300 bg-coastal-50/80 px-4 py-3.5 text-coastal-950 hover:bg-coastal-100/80 transition group"
      >
        <div>
          <p className="text-sm font-bold">Open Theme Studio →</p>
          <p className="text-[11px] text-coastal-800/80 mt-0.5">
            Full visual editor with live preview, presets, library, and publish flow.
          </p>
        </div>
        <ArrowRight className="w-4 h-4 shrink-0 text-coastal-700 group-hover:translate-x-0.5 transition" />
      </Link>

      <div className="rounded-2xl border border-sand-200 bg-sand-50/80 p-4 space-y-2">
        <div className="flex items-center gap-2 text-driftwood-900">
          <Palette className="w-4 h-4 text-coastal-700" />
          <h4 className="text-sm font-bold">Storefront theme</h4>
        </div>
        <p className="text-xs text-driftwood-600 leading-relaxed">
          Customise fonts and brand colours. Changes preview live; click Save to publish for
          every visitor (not only this browser).
        </p>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2 text-driftwood-900">
          <Wand2 className="w-4 h-4 text-coastal-700" />
          <h5 className="text-sm font-bold">Theme presets</h5>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setDraft(mergeSiteTheme(preset.theme))}
              className="rounded-2xl border border-sand-200 bg-white p-3 text-left hover:border-coastal-300 hover:bg-coastal-50/40 transition"
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-driftwood-950">{preset.label}</p>
                  <p className="text-[11px] text-driftwood-500 mt-0.5">{preset.description}</p>
                </div>
                <div className="flex items-center gap-1.5">
                  {[
                    preset.theme.colorPrimary,
                    preset.theme.colorPrimarySoft,
                    preset.theme.colorAccent,
                    preset.theme.colorHeading,
                  ].map((color) => (
                    <span
                      key={color}
                      className="w-5 h-5 rounded-full border border-white shadow-sm"
                      style={{ background: color }}
                    />
                  ))}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-bold uppercase tracking-wider text-driftwood-500">
          Font pairing
        </label>
        <select
          value={selectedPairId}
          onChange={(e) => {
            const pair = THEME_FONT_OPTIONS.find((p) => p.id === e.target.value);
            if (!pair) return;
            setDraft((prev) => ({
              ...prev,
              fontDisplay: pair.display,
              fontBody: pair.body,
            }));
          }}
          className="w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-sm text-driftwood-900"
        >
          {THEME_FONT_OPTIONS.map((pair) => (
            <option key={pair.id} value={pair.id}>
              {pair.label}
            </option>
          ))}
          {selectedPairId === 'custom' && (
            <option value="custom">Custom (from saved theme)</option>
          )}
        </select>
        <p
          className="text-sm pt-2"
          style={{
            fontFamily: `'${draft.fontDisplay}', Georgia, serif`,
            color: draft.colorHeading,
          }}
        >
          Heading preview: {draft.fontDisplay}
        </p>
        <p
          className="text-xs"
          style={{
            fontFamily: `'${draft.fontBody}', system-ui, sans-serif`,
            color: draft.colorText,
          }}
        >
          Body preview: {draft.fontBody}. Coastal living, curated by hand in Gansbaai.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {COLOR_FIELDS.map((field) => (
          <label
            key={field.key}
            className="flex items-center gap-3 rounded-xl border border-sand-200 bg-white p-3"
          >
            <input
              type="color"
              value={String(draft[field.key])}
              onChange={(e) => setColor(field.key, e.target.value.toUpperCase())}
              className="h-10 w-10 cursor-pointer rounded-lg border border-sand-300 bg-transparent p-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-driftwood-900">
                {field.label}
              </span>
              <span className="block text-[10px] text-driftwood-500">{field.hint}</span>
              <input
                type="text"
                value={String(draft[field.key])}
                onChange={(e) => setColor(field.key, e.target.value)}
                className="mt-1 w-full rounded-md border border-sand-200 px-2 py-1 font-mono text-[11px] text-driftwood-800"
              />
            </span>
          </label>
        ))}
      </div>

      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          background: draft.colorBackground,
          borderColor: draft.colorBorder,
          color: draft.colorText,
        }}
      >
        <p
          className="text-lg font-bold"
          style={{
            fontFamily: `'${draft.fontDisplay}', Georgia, serif`,
            color: draft.colorHeading,
          }}
        >
          Koekeloer preview card
        </p>
        <p
          className="text-xs leading-relaxed"
          style={{
            fontFamily: `'${draft.fontBody}', system-ui, sans-serif`,
            color: draft.colorMuted,
          }}
        >
          Soft coastal tones, artisan pieces, and a clear call to action.
        </p>
        <div className="flex flex-wrap gap-2">
          <span
            className="inline-flex px-4 py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: draft.colorPrimary }}
          >
            Primary button
          </span>
          <span
            className="inline-flex px-4 py-2 rounded-xl text-xs font-semibold"
            style={{
              background: draft.colorPrimarySoft,
              color: draft.colorPrimary,
              border: `1px solid ${draft.colorBorder}`,
            }}
          >
            Soft chip
          </span>
          <span
            className="inline-flex px-3 py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: draft.colorAccent }}
          >
            Accent
          </span>
        </div>
      </div>

      {error && (
        <p className="text-xs text-terracotta-700 bg-terracotta-50 border border-terracotta-200 rounded-xl px-3 py-2">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={saveTheme}
          disabled={saving}
          className={cn(
            'inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold text-white',
            saving ? 'bg-coastal-700/70' : 'bg-coastal-900 hover:bg-coastal-800'
          )}
        >
          {savedFlash ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          {saving ? 'Saving…' : savedFlash ? 'Saved' : 'Save theme'}
        </button>
        <button
          type="button"
          onClick={resetDefaults}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold border border-sand-300 bg-white text-driftwood-800 hover:bg-sand-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset defaults
        </button>
      </div>
    </div>
  );
}
