'use client';

import React, { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useBodyScrollLock } from '@/lib/use-body-scroll-lock';
import type { ProductSheetPreview } from '@/lib/product-sheet';

const PREVIEW_LIMIT = 80;

export default function ProductSheetActions({
  onMessage,
  onImported,
}: {
  onMessage: (message: string) => void;
  onImported: () => Promise<void> | void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState('');
  const [csv, setCsv] = useState('');
  const [preview, setPreview] = useState<ProductSheetPreview | null>(null);
  const [reading, setReading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  useBodyScrollLock(open);

  const reset = () => {
    setOpen(false);
    setPreview(null);
    setCsv('');
    setFileName('');
    setDialogError(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const close = () => {
    if (applying) return;
    reset();
  };

  const exportSheet = async () => {
    setExporting(true);
    try {
      const res = await fetch('/api/admin/products/export', { credentials: 'include' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error || 'Export failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `koekeloer-products-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      onMessage('Product sheet downloaded. Open it in Google Sheets with File → Import.');
    } catch (error) {
      onMessage(error instanceof Error ? error.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const loadPreview = async (text: string) => {
    setReading(true);
    setDialogError(null);
    setPreview(null);
    try {
      const res = await fetch('/api/admin/products/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv: text, apply: false }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Could not read the sheet');
      setPreview(json as ProductSheetPreview);
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Could not read the sheet');
    } finally {
      setReading(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setCsv(text);
    await loadPreview(text);
  };

  const apply = async () => {
    if (!csv || !preview?.canApply) return;
    setApplying(true);
    setDialogError(null);
    try {
      const res = await fetch('/api/admin/products/import', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, apply: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'Import failed');
      const created = json.result?.created || 0;
      const updated = json.result?.updated || 0;
      reset();
      onMessage(`Imported the sheet. Added ${created}, updated ${updated}.`);
      await onImported();
    } catch (error) {
      setDialogError(error instanceof Error ? error.message : 'Import failed');
    } finally {
      setApplying(false);
    }
  };

  const shown = preview?.products.slice(0, PREVIEW_LIMIT) || [];
  const hiddenCount = (preview?.products.length || 0) - shown.length;

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => void exportSheet()}
        disabled={exporting}
        className="inline-flex items-center gap-1.5 text-xs font-semibold border border-sand-300 px-3 py-2 rounded-lg text-driftwood-800 disabled:opacity-50"
      >
        <Download className="w-3.5 h-3.5" />
        {exporting ? 'Exporting…' : 'Export sheet'}
      </button>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold border border-sand-300 px-3 py-2 rounded-lg text-driftwood-800"
      >
        <Upload className="w-3.5 h-3.5" />
        Import sheet
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-start sm:items-center justify-center overflow-hidden p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-sheet-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[min(92dvh,92vh)] flex flex-col overflow-hidden my-auto shadow-2xl">
            <div className="px-6 pt-6 pb-3 border-b border-sand-100 shrink-0 flex items-center justify-between gap-3">
              <h3 id="product-sheet-title" className="font-serif text-lg font-bold">
                Import product sheet
              </h3>
              <button
                type="button"
                onClick={close}
                disabled={applying}
                className="text-xs font-semibold text-driftwood-500 hover:text-driftwood-900 disabled:opacity-50"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto overscroll-contain flex-1 min-h-0 space-y-4 text-xs">
              <div className="rounded-xl border border-coastal-200 bg-coastal-50 px-4 py-3 text-coastal-950 leading-relaxed space-y-1">
                <p>In Google Sheets, use File → Import to open the export, then File → Download → Comma-separated values (.csv).</p>
                <p>Each size, colour, or finish is its own row. Listing details sit on the first row of a product. Leave product id and option id as they were exported.</p>
                <p>Products missing from the file stay as they are. A size missing from the file is taken off sale.</p>
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg bg-coastal-800 text-white font-semibold px-3 py-2">
                <Upload className="w-3.5 h-3.5" />
                Choose CSV
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="sr-only"
                  onChange={(event) => void onFile(event.target.files?.[0])}
                />
              </label>
              {fileName && <p className="text-driftwood-600">{fileName}</p>}
              {reading && <p className="text-driftwood-500">Reading the sheet…</p>}
              {dialogError && (
                <p className="rounded-lg border border-terracotta-200 bg-terracotta-50 px-3 py-2 text-terracotta-800">
                  {dialogError}
                </p>
              )}

              {preview && (
                <div className="space-y-3">
                  <p className="font-semibold text-driftwood-900">
                    {preview.summary.creates} to add, {preview.summary.updates} to update,{' '}
                    {preview.summary.unchanged} unchanged
                    {preview.summary.errors > 0 ? `, ${preview.summary.errors} with errors` : ''}.
                  </p>
                  {preview.summary.optionsUnpublished > 0 && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950">
                      {preview.summary.optionsUnpublished} option
                      {preview.summary.optionsUnpublished === 1 ? '' : 's'} will be taken off sale because
                      {preview.summary.optionsUnpublished === 1 ? ' it is' : ' they are'} no longer in the sheet.
                    </p>
                  )}
                  {preview.fileErrors.map((error) => (
                    <p key={error} className="rounded-lg border border-terracotta-200 bg-terracotta-50 px-3 py-2 text-terracotta-800">
                      {error}
                    </p>
                  ))}
                  {preview.warnings.map((warning) => (
                    <p key={warning} className="text-driftwood-600">
                      {warning}
                    </p>
                  ))}
                  <div className="space-y-2">
                    {shown.map((product, index) => (
                      <article
                        key={`${product.action}-${product.productId || product.name}-${index}`}
                        className="rounded-xl border border-sand-200 px-3 py-2 space-y-1"
                      >
                        <p className="font-semibold text-driftwood-950">
                          {product.name}{' '}
                          <span className="font-medium text-driftwood-500">
                            {product.action === 'create'
                              ? 'new'
                              : product.action === 'update'
                                ? 'update'
                                : 'needs a fix'}
                          </span>
                        </p>
                        {product.changes.map((change, changeIndex) => (
                          <p key={`${index}-change-${changeIndex}`} className="text-driftwood-700">
                            {change}
                          </p>
                        ))}
                        {product.errors.map((error, errorIndex) => (
                          <p key={`${index}-error-${errorIndex}`} className="text-terracotta-700">
                            {error}
                          </p>
                        ))}
                      </article>
                    ))}
                    {hiddenCount > 0 && (
                      <p className="text-driftwood-500">And {hiddenCount} more products in this file.</p>
                    )}
                  </div>
                  {!preview.canApply && preview.summary.errors === 0 && preview.fileErrors.length === 0 && (
                    <p className="text-driftwood-600">Nothing in this file is different from the catalogue.</p>
                  )}
                  {!preview.canApply && (preview.summary.errors > 0 || preview.fileErrors.length > 0) && (
                    <p className="text-driftwood-600">Nothing is saved until every error is fixed.</p>
                  )}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-sand-100 shrink-0 flex justify-end gap-2">
              <button
                type="button"
                onClick={close}
                disabled={applying}
                className="text-xs font-semibold px-3 py-2 rounded-lg text-driftwood-600 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void apply()}
                disabled={!preview?.canApply || applying}
                className="text-xs font-semibold bg-coastal-800 text-white px-3 py-2 rounded-lg disabled:opacity-50"
              >
                {applying ? 'Importing…' : 'Apply changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
