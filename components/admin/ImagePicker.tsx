'use client';

import React, { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2, Upload, ZoomIn } from 'lucide-react';
import { cn } from '@/lib/utils';
import ImageLightbox from '@/components/ImageLightbox';

type ImagePickerProps = {
  label: string;
  value: string;
  onChange: (url: string) => void;
  aspectClassName?: string;
};

function isPersistableImageUrl(url: string): boolean {
  const t = url.trim();
  if (!t) return false;
  if (t.startsWith('data:')) return false;
  if (t.startsWith('/') && !t.startsWith('//') && !t.includes('://')) return true;
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export default function ImagePicker({
  label,
  value,
  onChange,
  aspectClassName = 'aspect-video',
}: ImagePickerProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUrl, setShowUrl] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setError(null);

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG, WebP, or GIF).');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Image must be under 4MB.');
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: form,
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error ||
            'Upload failed. Image storage may not be configured on the server.'
        );
      }
      if (!data.url || !isPersistableImageUrl(String(data.url))) {
        throw new Error('Upload returned an invalid image URL.');
      }
      onChange(String(data.url));
      setError(null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not upload image.';
      setError(message);
      // Do NOT fall back to data: URLs — they cannot be saved on products.
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-sand-700">
          {label}
        </span>
        <button
          type="button"
          onClick={() => setShowUrl((v) => !v)}
          className="text-[10px] font-semibold text-coastal-700 hover:text-coastal-950 flex items-center gap-1"
        >
          <Link2 className="w-3 h-3" />
          {showUrl ? 'Hide URL' : 'Use URL'}
        </button>
      </div>

      <div
        className={cn(
          'relative w-full overflow-hidden rounded-xl border border-sand-300 bg-sand-100 group',
          aspectClassName
        )}
      >
        {value && isPersistableImageUrl(value) ? (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="block w-full h-full"
            aria-label={`Enlarge ${label}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt={label} className="w-full h-full object-cover" />
          </button>
        ) : value?.startsWith('data:') ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-terracotta-700 gap-1 px-3 text-center bg-terracotta-50">
            <ImagePlus className="w-8 h-8" />
            <span className="text-[11px] font-medium">
              Temporary preview only. Upload again so it can be saved.
            </span>
          </div>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-driftwood-400 gap-1">
            <ImagePlus className="w-8 h-8" />
            <span className="text-[11px] font-medium">No image</span>
          </div>
        )}

        <div className="absolute inset-0 bg-driftwood-950/0 group-hover:bg-driftwood-950/45 transition flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="px-3 py-2 bg-white text-driftwood-900 text-xs font-bold rounded-lg shadow flex items-center gap-1.5"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            {value ? 'Change image' : 'Upload image'}
          </button>
          {value && isPersistableImageUrl(value) && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="px-3 py-2 bg-white text-driftwood-900 text-xs font-bold rounded-lg shadow flex items-center gap-1.5"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              Zoom
            </button>
          )}
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="p-2 bg-white text-terracotta-700 rounded-lg shadow"
              title="Remove image"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      {zoomOpen && value && isPersistableImageUrl(value) && (
        <ImageLightbox images={[value]} alt={label} onClose={() => setZoomOpen(false)} />
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="flex-1 py-2 px-3 bg-coastal-900 hover:bg-coastal-800 disabled:opacity-60 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5"
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          {value ? 'Change image' : 'Upload image'}
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0] || null)}
      />

      {showUrl && (
        <input
          type="url"
          value={value.startsWith('data:') ? '' : value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder="https://… or /fb-images/…"
          className="w-full bg-sand-50 border border-sand-300 rounded-xl px-3 py-2.5 text-xs text-driftwood-900 focus:outline-none focus:border-coastal-700"
        />
      )}

      {error && (
        <p className="text-[11px] text-terracotta-700 font-medium leading-relaxed">{error}</p>
      )}
    </div>
  );
}
