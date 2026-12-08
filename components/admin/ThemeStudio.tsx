'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Check,
  Copy,
  LayoutTemplate,
  Loader2,
  Monitor,
  Pencil,
  RotateCcw,
  Save,
  SaveAll,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
  ArrowLeft,
} from 'lucide-react';
import {
  THEME_FONT_PAIRS,
  THEME_PRESETS,
  defaultThemeConfig,
  mergeThemeConfig,
  themeContrastWarnings,
  type ThemeConfig,
  type ThemeFontPairId,
} from '@/lib/theme-config';
import { cn } from '@/lib/utils';
import ThemeStudioPreview, { type PreviewViewport } from '@/components/admin/ThemeStudioPreview';

type LibraryItem = {
  id: string;
  name: string;
  description: string | null;
  slug: string;
  isSystem: boolean;
  presetId: string | null;
  updatedAt: string;
  createdAt: string;
};

type StudioState = {
  published: {
    themeId: string | null;
    name: string;
    config: ThemeConfig;
    publishedAt: string | null;
  };
  draft: {
    themeId: string | null;
    name: string;
    config: ThemeConfig;
    isDirty: boolean;
  };
  library: LibraryItem[];
  presets: { id: string; name: string; description: string }[];
  warnings?: string[];
};

type SectionId =
  | 'global'
  | 'typography'
  | 'header'
  | 'buttons'
  | 'cards'
  | 'layout'
  | 'footer'
  | 'branding';

const SECTIONS: { id: SectionId; label: string }[] = [
  { id: 'global', label: 'Global' },
  { id: 'typography', label: 'Typography' },
  { id: 'header', label: 'Header' },
  { id: 'buttons', label: 'Buttons' },
  { id: 'cards', label: 'Cards' },
  { id: 'layout', label: 'Layout' },
  { id: 'footer', label: 'Footer' },
  { id: 'branding', label: 'Branding' },
];

const COLOR_KEYS: { key: keyof ThemeConfig['colors']; label: string }[] = [
  { key: 'background', label: 'Background' },
  { key: 'surface', label: 'Surface' },
  { key: 'surfaceMuted', label: 'Surface muted' },
  { key: 'text', label: 'Text' },
  { key: 'textSecondary', label: 'Text secondary' },
  { key: 'textMuted', label: 'Text muted' },
  { key: 'heading', label: 'Heading' },
  { key: 'primary', label: 'Primary' },
  { key: 'primaryHover', label: 'Primary hover' },
  { key: 'primarySoft', label: 'Primary soft' },
  { key: 'accent', label: 'Accent' },
  { key: 'accentHover', label: 'Accent hover' },
  { key: 'border', label: 'Border' },
  { key: 'sale', label: 'Sale' },
  { key: 'headerBg', label: 'Header bg' },
  { key: 'footerBg', label: 'Footer bg' },
  { key: 'footerText', label: 'Footer text' },
  { key: 'buttonText', label: 'Button text' },
  { key: 'link', label: 'Link' },
  { key: 'announcementBg', label: 'Announcement bg' },
  { key: 'announcementText', label: 'Announcement text' },
  { key: 'success', label: 'Success' },
  { key: 'warning', label: 'Warning' },
  { key: 'error', label: 'Error' },
];

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <label className="flex items-center gap-2 min-w-0">
      <input
        type="color"
        value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : '#000000'}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        className="h-8 w-8 shrink-0 cursor-pointer rounded-md border border-sand-300 bg-white p-0.5"
      />
      <span className="flex-1 min-w-0">
        <span className="block text-[11px] font-medium text-driftwood-800 truncate">{label}</span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-0.5 w-full rounded-md border border-sand-200 bg-white px-1.5 py-0.5 text-[10px] font-mono text-driftwood-700"
          maxLength={7}
        />
      </span>
    </label>
  );
}

function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (n: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-driftwood-800">{label}</span>
        <span className="text-[10px] font-mono text-driftwood-500">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-coastal-700"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="block space-y-1">
      <span className="text-[11px] font-medium text-driftwood-800">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-sand-300 bg-white px-2.5 py-2 text-xs text-driftwood-900"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ToggleField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 py-1">
      <span className="text-[11px] font-medium text-driftwood-800">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative h-5 w-9 rounded-full transition',
          checked ? 'bg-coastal-600' : 'bg-sand-300'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition',
            checked && 'translate-x-4'
          )}
        />
      </button>
    </label>
  );
}

export default function ThemeStudio() {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [state, setState] = useState<StudioState | null>(null);
  const [localConfig, setLocalConfig] = useState<ThemeConfig>(() => defaultThemeConfig());
  const [localName, setLocalName] = useState('Draft');
  const [localDirty, setLocalDirty] = useState(false);
  const [serverDirty, setServerDirty] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [section, setSection] = useState<SectionId>('global');
  const [viewport, setViewport] = useState<PreviewViewport>('desktop');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  const skipDebounce = useRef(true);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showFlash = useCallback((msg: string) => {
    setFlash(msg);
    if (flashTimer.current) clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 2800);
  }, []);

  const applyServerState = useCallback((data: StudioState & { warnings?: string[] }) => {
    setState(data);
    setLocalConfig(mergeThemeConfig(data.draft.config));
    setLocalName(data.draft.name);
    setServerDirty(data.draft.isDirty);
    setLocalDirty(false);
    setWarnings(data.warnings?.length ? data.warnings : themeContrastWarnings(data.draft.config));
    skipDebounce.current = true;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/themes', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to load themes');
      applyServerState(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load themes');
    } finally {
      setLoading(false);
    }
  }, [applyServerState]);

  useEffect(() => {
    void load();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (flashTimer.current) clearTimeout(flashTimer.current);
    };
  }, [load]);

  const postAction = useCallback(
    async (body: Record<string, unknown>, opts?: { silent?: boolean }) => {
      if (!opts?.silent) setBusy(true);
      setError(null);
      try {
        const res = await fetch('/api/admin/themes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Action failed');
        applyServerState(data);
        return data as StudioState;
      } catch (e) {
        const msg = e instanceof Error ? e.message : 'Action failed';
        setError(msg);
        throw e;
      } finally {
        if (!opts?.silent) setBusy(false);
      }
    },
    [applyServerState]
  );

  // Debounced save_draft after local edits
  useEffect(() => {
    if (skipDebounce.current) {
      skipDebounce.current = false;
      return;
    }
    if (!state) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSaveStatus('saving');
    debounceRef.current = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('/api/admin/themes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'save_draft',
              config: localConfig,
              name: localName,
              themeId: state.draft.themeId,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(data.error || 'Failed to save draft');
          setState(data);
          setServerDirty(data.draft.isDirty);
          setLocalDirty(false);
          setWarnings(
            data.warnings?.length ? data.warnings : themeContrastWarnings(data.draft.config)
          );
          setSaveStatus('saved');
          setTimeout(() => setSaveStatus('idle'), 1500);
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Failed to save draft');
          setSaveStatus('idle');
        }
      })();
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [localConfig, localName, state?.draft.themeId]);

  const patchConfig = useCallback((updater: (prev: ThemeConfig) => ThemeConfig) => {
    setLocalConfig((prev) => {
      const next = mergeThemeConfig(updater(prev));
      setWarnings(themeContrastWarnings(next));
      return next;
    });
    setLocalDirty(true);
  }, []);

  const draftThemeMeta = state?.library.find((t) => t.id === state.draft.themeId);
  const canSaveExisting = Boolean(draftThemeMeta && !draftThemeMeta.isSystem);
  const canMutateDraftTheme = Boolean(draftThemeMeta && !draftThemeMeta.isSystem);

  const localWarnings = warnings.length
    ? warnings
    : themeContrastWarnings(localConfig);

  async function handleSaveDraft() {
    if (!state) return;
    setBusy(true);
    try {
      await postAction({
        action: 'save_draft',
        config: localConfig,
        name: localName,
        themeId: state.draft.themeId,
      });
      showFlash('Draft saved');
    } catch {
      /* error set */
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveAs() {
    const name = window.prompt('Name for new theme', localName || 'My theme');
    if (!name?.trim()) return;
    try {
      await postAction({ action: 'save_as', name: name.trim() });
      showFlash('Theme saved to library');
    } catch {
      /* */
    }
  }

  async function handleSaveExisting() {
    if (!state?.draft.themeId || !canSaveExisting) return;
    const name = window.prompt('Theme name', localName);
    if (!name?.trim()) return;
    try {
      await postAction({
        action: 'save_existing',
        themeId: state.draft.themeId,
        name: name.trim(),
      });
      showFlash('Theme updated in library');
    } catch {
      /* */
    }
  }

  async function handleDuplicate() {
    if (!state?.draft.themeId) {
      setError('Load or save a theme first to duplicate');
      return;
    }
    try {
      await postAction({ action: 'duplicate', themeId: state.draft.themeId });
      showFlash('Theme duplicated');
    } catch {
      /* */
    }
  }

  async function handleRename() {
    if (!state?.draft.themeId || !canMutateDraftTheme) return;
    const name = window.prompt('Rename theme', localName);
    if (!name?.trim()) return;
    try {
      await postAction({
        action: 'rename',
        themeId: state.draft.themeId,
        name: name.trim(),
      });
      showFlash('Theme renamed');
    } catch {
      /* */
    }
  }

  async function handleDelete() {
    if (!state?.draft.themeId || !canMutateDraftTheme) return;
    if (!window.confirm(`Delete custom theme “${localName}”? This cannot be undone.`)) return;
    try {
      await postAction({ action: 'delete', themeId: state.draft.themeId });
      showFlash('Theme deleted');
    } catch {
      /* */
    }
  }

  async function handleDiscard() {
    if (!window.confirm('Discard draft and restore the published theme?')) return;
    try {
      await postAction({ action: 'discard' });
      showFlash('Draft discarded');
    } catch {
      /* */
    }
  }

  async function handlePublish() {
    if (!window.confirm('Publish this draft to the live storefront?')) return;
    try {
      // Persist latest local edits first
      if (state) {
        await postAction(
          {
            action: 'save_draft',
            config: localConfig,
            name: localName,
            themeId: state.draft.themeId,
          },
          { silent: true }
        );
      }
      await postAction({ action: 'publish' });
      showFlash('Theme published');
    } catch {
      /* */
    }
  }

  async function handleApplyPreset(presetId: string) {
    try {
      await postAction({ action: 'apply_preset', presetId });
      showFlash('Preset applied to draft');
    } catch {
      /* */
    }
  }

  async function handleLoadTheme(themeId: string) {
    try {
      await postAction({ action: 'load_theme', themeId });
      showFlash('Theme loaded into draft');
    } catch {
      /* */
    }
  }

  function handleResetPreset() {
    const presetId = localConfig.presetId || 'koekeloer-coastal';
    void handleApplyPreset(presetId);
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F4EF] flex items-center justify-center gap-2 text-driftwood-700">
        <Loader2 className="w-5 h-5 animate-spin text-coastal-700" />
        <span className="text-sm font-medium">Loading Theme Studio…</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-driftwood-900 flex flex-col">
      {/* Top bar */}
      <div className="border-b border-sand-300/80 bg-[#FFFDFB]">
        <div className="px-3 sm:px-4 py-2.5 flex flex-wrap items-center gap-2 justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-driftwood-700 hover:text-coastal-800 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Admin
            </Link>
            <div className="h-4 w-px bg-sand-300" />
            <div className="flex items-center gap-2 min-w-0">
              <LayoutTemplate className="w-4 h-4 text-coastal-700 shrink-0" />
              <h1 className="font-serif text-lg font-bold text-driftwood-950 truncate">
                Theme Studio
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveDraft()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50 inline-flex items-center gap-1"
            >
              <Save className="w-3 h-3" />
              Save draft
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveAs()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50"
            >
              Save as new
            </button>
            {canSaveExisting && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveExisting()}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50 inline-flex items-center gap-1"
              >
                <SaveAll className="w-3 h-3" />
                Save existing
              </button>
            )}
            <button
              type="button"
              disabled={busy || !state?.draft.themeId}
              onClick={() => void handleDuplicate()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50 inline-flex items-center gap-1"
            >
              <Copy className="w-3 h-3" />
              Duplicate
            </button>
            {canMutateDraftTheme && (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRename()}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50 inline-flex items-center gap-1"
                >
                  <Pencil className="w-3 h-3" />
                  Rename
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete()}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-red-200 text-red-800 hover:bg-red-50 disabled:opacity-50 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Delete
                </button>
              </>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDiscard()}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              Discard
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleResetPreset}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-sand-300 hover:bg-sand-50 disabled:opacity-50"
            >
              Reset to preset
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePublish()}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-coastal-700 text-white hover:bg-coastal-800 disabled:opacity-50 inline-flex items-center gap-1 shadow-sm"
            >
              <Upload className="w-3 h-3" />
              Publish
            </button>
          </div>
        </div>

        {/* Status bar */}
        <div className="px-3 sm:px-4 py-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] border-t border-sand-200/80 bg-sand-50/60">
          <div>
            <span className="text-driftwood-500">Published:</span>{' '}
            <strong className="text-driftwood-900">{state?.published.name ?? 'None'}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-driftwood-500">Draft:</span>
            <input
              value={localName}
              onChange={(e) => {
                setLocalName(e.target.value);
                setLocalDirty(true);
              }}
              className="rounded-md border border-sand-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-driftwood-900 max-w-[180px]"
            />
          </div>
          <div className="flex items-center gap-2">
            {(localDirty || serverDirty) ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 font-semibold">
                Draft unsaved / dirty
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 px-2 py-0.5 font-semibold">
                <Check className="w-3 h-3" />
                In sync with published
              </span>
            )}
            {saveStatus === 'saving' && (
              <span className="text-driftwood-500 inline-flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Saving…
              </span>
            )}
            {saveStatus === 'saved' && (
              <span className="text-emerald-700 font-medium">Draft persisted</span>
            )}
          </div>
          {draftThemeMeta?.isSystem && (
            <span className="text-driftwood-500">System theme (rename/delete locked)</span>
          )}
        </div>

        {(error || flash) && (
          <div className="px-3 sm:px-4 pb-2">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 text-red-900 text-[11px] font-medium px-3 py-2">
                {error}
              </div>
            )}
            {flash && !error && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-[11px] font-medium px-3 py-2 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                {flash}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main split */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* Left controls */}
        <aside className="w-full lg:w-[380px] xl:w-[420px] shrink-0 border-b lg:border-b-0 lg:border-r border-sand-300 bg-[#FFFDFB] flex flex-col max-h-[48vh] lg:max-h-none lg:h-[calc(100vh-7.5rem)]">
          <div className="p-3 space-y-4 overflow-y-auto flex-1">
            {/* Presets */}
            <section className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-coastal-800">
                Presets
              </h2>
              <div className="grid grid-cols-1 gap-1.5">
                {(state?.presets?.length ? state.presets : THEME_PRESETS.map((p) => ({
                  id: p.id,
                  name: p.name,
                  description: p.description,
                }))).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleApplyPreset(p.id)}
                    className={cn(
                      'text-left rounded-xl border px-2.5 py-2 transition',
                      localConfig.presetId === p.id
                        ? 'border-coastal-400 bg-coastal-50/70'
                        : 'border-sand-200 bg-white hover:border-coastal-300'
                    )}
                  >
                    <p className="text-xs font-bold text-driftwood-950">{p.name}</p>
                    <p className="text-[10px] text-driftwood-500 mt-0.5 line-clamp-2">
                      {p.description}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {/* Library */}
            <section className="space-y-2">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-coastal-800">
                Theme library
              </h2>
              <ul className="space-y-1 max-h-40 overflow-y-auto">
                {(state?.library ?? []).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLoadTheme(t.id)}
                      className={cn(
                        'w-full text-left rounded-lg border px-2.5 py-1.5 text-[11px] transition',
                        state?.draft.themeId === t.id
                          ? 'border-coastal-400 bg-coastal-50/60 font-semibold'
                          : 'border-sand-200 bg-white hover:bg-sand-50'
                      )}
                    >
                      <span className="text-driftwood-900">{t.name}</span>
                      {t.isSystem && (
                        <span className="ml-1.5 text-[9px] uppercase tracking-wide text-driftwood-400">
                          system
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {/* Contrast warnings */}
            {localWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 text-amber-900 text-[11px] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Contrast warnings
                </div>
                {localWarnings.map((w) => (
                  <p key={w} className="text-[10px] text-amber-900/90 leading-snug">
                    {w}
                  </p>
                ))}
              </div>
            )}

            {/* Section tabs */}
            <div className="flex flex-wrap gap-1">
              {SECTIONS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={cn(
                    'px-2 py-1 rounded-lg text-[10px] font-semibold border transition',
                    section === s.id
                      ? 'bg-coastal-700 text-white border-coastal-700'
                      : 'bg-white text-driftwood-700 border-sand-300 hover:border-coastal-400'
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Controls by section */}
            <div className="space-y-3 pb-6">
              {section === 'global' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {COLOR_KEYS.map((c) => (
                    <ColorField
                      key={c.key}
                      label={c.label}
                      value={localConfig.colors[c.key]}
                      onChange={(hex) =>
                        patchConfig((prev) => ({
                          ...prev,
                          colors: { ...prev.colors, [c.key]: hex },
                          presetId: null,
                        }))
                      }
                    />
                  ))}
                </div>
              )}

              {section === 'typography' && (
                <div className="space-y-3">
                  <SelectField
                    label="Font pair"
                    value={localConfig.typography.fontPairId}
                    options={THEME_FONT_PAIRS.map((p) => ({ value: p.id, label: p.label }))}
                    onChange={(id) => {
                      const pair = THEME_FONT_PAIRS.find((p) => p.id === id);
                      if (!pair) return;
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        typography: {
                          ...prev.typography,
                          fontPairId: pair.id as ThemeFontPairId,
                          headingFont: pair.display,
                          bodyFont: pair.body,
                        },
                      }));
                    }}
                  />
                  <SliderField
                    label="Heading scale"
                    value={localConfig.typography.scaleHeading}
                    min={0.9}
                    max={1.25}
                    step={0.01}
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        typography: { ...prev.typography, scaleHeading: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Body scale"
                    value={localConfig.typography.scaleBody}
                    min={0.9}
                    max={1.15}
                    step={0.01}
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        typography: { ...prev.typography, scaleBody: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Heading weight"
                    value={localConfig.typography.headingWeight}
                    min={400}
                    max={800}
                    step={100}
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        typography: { ...prev.typography, headingWeight: n },
                      }))
                    }
                  />
                  <SelectField
                    label="Section heading align"
                    value={localConfig.sections.headingAlign}
                    options={[
                      { value: 'left', label: 'Left' },
                      { value: 'center', label: 'Center' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        sections: {
                          ...prev.sections,
                          headingAlign: v as 'left' | 'center',
                        },
                      }))
                    }
                  />
                  <SelectField
                    label="Eyebrow style"
                    value={localConfig.sections.eyebrowStyle}
                    options={[
                      { value: 'caps', label: 'Small caps' },
                      { value: 'plain', label: 'Plain' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        sections: {
                          ...prev.sections,
                          eyebrowStyle: v as 'caps' | 'plain',
                        },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'header' && (
                <div className="space-y-3">
                  <SelectField
                    label="Header style"
                    value={localConfig.header.style}
                    options={[
                      { value: 'light', label: 'Light' },
                      { value: 'solid', label: 'Solid' },
                      { value: 'transparent', label: 'Transparent' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        header: {
                          ...prev.header,
                          style: v as ThemeConfig['header']['style'],
                        },
                      }))
                    }
                  />
                  <ToggleField
                    label="Sticky header"
                    checked={localConfig.header.sticky}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        header: { ...prev.header, sticky: v },
                      }))
                    }
                  />
                  <ToggleField
                    label="Show announcement bar"
                    checked={localConfig.header.showAnnouncement}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        header: { ...prev.header, showAnnouncement: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Logo scale"
                    value={localConfig.header.logoScale}
                    min={0.7}
                    max={1.4}
                    step={0.05}
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        header: { ...prev.header, logoScale: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Nav spacing"
                    value={localConfig.header.navSpacing}
                    min={12}
                    max={40}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        header: { ...prev.header, navSpacing: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Header height"
                    value={localConfig.layout.headerHeight}
                    min={56}
                    max={96}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, headerHeight: n },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'buttons' && (
                <div className="space-y-3">
                  <SelectField
                    label="Primary style"
                    value={localConfig.buttons.primaryStyle}
                    options={[
                      { value: 'solid', label: 'Solid' },
                      { value: 'soft', label: 'Soft' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        buttons: {
                          ...prev.buttons,
                          primaryStyle: v as 'solid' | 'soft',
                        },
                      }))
                    }
                  />
                  <SelectField
                    label="Secondary style"
                    value={localConfig.buttons.secondaryStyle}
                    options={[
                      { value: 'outline', label: 'Outline' },
                      { value: 'ghost', label: 'Ghost' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        buttons: {
                          ...prev.buttons,
                          secondaryStyle: v as 'outline' | 'ghost',
                        },
                      }))
                    }
                  />
                  <SliderField
                    label="Button height"
                    value={localConfig.buttons.height}
                    min={36}
                    max={56}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        buttons: { ...prev.buttons, height: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Horizontal padding"
                    value={localConfig.buttons.paddingX}
                    min={12}
                    max={40}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        buttons: { ...prev.buttons, paddingX: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Button radius"
                    value={localConfig.shape.buttonRadius}
                    min={0}
                    max={28}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        shape: { ...prev.shape, buttonRadius: n },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'cards' && (
                <div className="space-y-3">
                  <SelectField
                    label="Image aspect"
                    value={localConfig.productCard.imageAspect}
                    options={[
                      { value: '4/5', label: '4:5 portrait' },
                      { value: '3/4', label: '3:4' },
                      { value: '1/1', label: '1:1 square' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        productCard: {
                          ...prev.productCard,
                          imageAspect: v as ThemeConfig['productCard']['imageAspect'],
                        },
                      }))
                    }
                  />
                  <ToggleField
                    label="Show category"
                    checked={localConfig.productCard.showCategory}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        productCard: { ...prev.productCard, showCategory: v },
                      }))
                    }
                  />
                  <ToggleField
                    label="Card shadow"
                    checked={localConfig.productCard.shadow}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        productCard: { ...prev.productCard, shadow: v },
                      }))
                    }
                  />
                  <ToggleField
                    label="Hover lift"
                    checked={localConfig.productCard.hoverLift}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        productCard: { ...prev.productCard, hoverLift: v },
                      }))
                    }
                  />
                  <SliderField
                    label="Card radius"
                    value={localConfig.shape.cardRadius}
                    min={0}
                    max={32}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        shape: { ...prev.shape, cardRadius: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Image radius"
                    value={localConfig.shape.imageRadius}
                    min={0}
                    max={28}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        shape: { ...prev.shape, imageRadius: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Card gap"
                    value={localConfig.layout.cardGap}
                    min={12}
                    max={40}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, cardGap: n },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'layout' && (
                <div className="space-y-3">
                  <SliderField
                    label="Max width"
                    value={localConfig.layout.maxWidth}
                    min={960}
                    max={1600}
                    step={10}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, maxWidth: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Page padding"
                    value={localConfig.layout.pagePadding}
                    min={12}
                    max={48}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, pagePadding: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Section spacing"
                    value={localConfig.layout.sectionSpacing}
                    min={48}
                    max={140}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, sectionSpacing: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Grid gap"
                    value={localConfig.layout.gridGap}
                    min={8}
                    max={40}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, gridGap: n },
                      }))
                    }
                  />
                  <SliderField
                    label="Input radius"
                    value={localConfig.shape.inputRadius}
                    min={0}
                    max={24}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        shape: { ...prev.shape, inputRadius: n },
                      }))
                    }
                  />
                  <SelectField
                    label="Default section background"
                    value={localConfig.sections.defaultBackground}
                    options={[
                      { value: 'page', label: 'Page' },
                      { value: 'surface', label: 'Surface' },
                      { value: 'soft', label: 'Soft muted' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        sections: {
                          ...prev.sections,
                          defaultBackground: v as ThemeConfig['sections']['defaultBackground'],
                        },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'footer' && (
                <div className="space-y-3">
                  <SelectField
                    label="Footer style"
                    value={localConfig.footer.style}
                    options={[
                      { value: 'dark', label: 'Dark' },
                      { value: 'light', label: 'Light' },
                      { value: 'brand', label: 'Brand primary' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        footer: {
                          ...prev.footer,
                          style: v as ThemeConfig['footer']['style'],
                        },
                      }))
                    }
                  />
                  <SelectField
                    label="Columns"
                    value={String(localConfig.footer.columns)}
                    options={[
                      { value: '3', label: '3 columns' },
                      { value: '4', label: '4 columns' },
                    ]}
                    onChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        footer: {
                          ...prev.footer,
                          columns: Number(v) as 3 | 4,
                        },
                      }))
                    }
                  />
                  <SliderField
                    label="Footer spacing"
                    value={localConfig.layout.footerSpacing}
                    min={32}
                    max={96}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        layout: { ...prev.layout, footerSpacing: n },
                      }))
                    }
                  />
                  <ColorField
                    label="Footer background"
                    value={localConfig.colors.footerBg}
                    onChange={(hex) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        colors: { ...prev.colors, footerBg: hex },
                      }))
                    }
                  />
                  <ColorField
                    label="Footer text"
                    value={localConfig.colors.footerText}
                    onChange={(hex) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        colors: { ...prev.colors, footerText: hex },
                      }))
                    }
                  />
                </div>
              )}

              {section === 'branding' && (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-driftwood-800">Logo URL</span>
                    <input
                      type="text"
                      value={localConfig.branding.logoUrl ?? ''}
                      placeholder="/images/logo.svg"
                      onChange={(e) =>
                        patchConfig((prev) => ({
                          ...prev,
                          presetId: null,
                          branding: {
                            ...prev.branding,
                            logoUrl: e.target.value.trim() || null,
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-sand-300 bg-white px-2.5 py-2 text-xs"
                    />
                  </label>
                  <SliderField
                    label="Logo width"
                    value={localConfig.branding.logoWidth}
                    min={80}
                    max={280}
                    suffix="px"
                    onChange={(n) =>
                      patchConfig((prev) => ({
                        ...prev,
                        presetId: null,
                        branding: { ...prev.branding, logoWidth: n },
                      }))
                    }
                  />
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-driftwood-800">Favicon URL</span>
                    <input
                      type="text"
                      value={localConfig.branding.faviconUrl ?? ''}
                      onChange={(e) =>
                        patchConfig((prev) => ({
                          ...prev,
                          presetId: null,
                          branding: {
                            ...prev.branding,
                            faviconUrl: e.target.value.trim() || null,
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-sand-300 bg-white px-2.5 py-2 text-xs"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-driftwood-800">
                      Footer logo URL
                    </span>
                    <input
                      type="text"
                      value={localConfig.branding.footerLogoUrl ?? ''}
                      onChange={(e) =>
                        patchConfig((prev) => ({
                          ...prev,
                          presetId: null,
                          branding: {
                            ...prev.branding,
                            footerLogoUrl: e.target.value.trim() || null,
                          },
                        }))
                      }
                      className="w-full rounded-xl border border-sand-300 bg-white px-2.5 py-2 text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Preview pane */}
        <div className="flex-1 flex flex-col min-w-0 min-h-[52vh] lg:h-[calc(100vh-7.5rem)]">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-sand-300 bg-sand-50/80">
            <p className="text-[11px] font-medium text-driftwood-600">Live preview</p>
            <div className="flex items-center gap-1 rounded-xl border border-sand-300 bg-white p-0.5">
              {(
                [
                  { id: 'desktop' as const, icon: Monitor, label: 'Desktop' },
                  { id: 'tablet' as const, icon: Tablet, label: 'Tablet' },
                  { id: 'mobile' as const, icon: Smartphone, label: 'Mobile' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  title={v.label}
                  onClick={() => setViewport(v.id)}
                  className={cn(
                    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition',
                    viewport === v.id
                      ? 'bg-coastal-700 text-white'
                      : 'text-driftwood-600 hover:bg-sand-100'
                  )}
                >
                  <v.icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{v.label}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <ThemeStudioPreview config={localConfig} viewport={viewport} />
          </div>
        </div>
      </div>
    </div>
  );
}
