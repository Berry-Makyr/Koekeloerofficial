/**
 * Kyte catalog exports often include a full image plus a thumb_280_ duplicate.
 * Keep unique display-worthy URLs only.
 */
export function normalizeProductImages(images: string[] | undefined | null): string[] {
  if (!images?.length) return [];

  const cleaned = images
    .map((url) => (typeof url === 'string' ? url.trim() : ''))
    .filter(Boolean);

  const isThumb = (url: string) =>
    /thumb_\d+_/i.test(url) || /%2Fthumb_\d+_/i.test(decodeURIComponent(safeDecode(url)));

  const fullRes = cleaned.filter((url) => !isThumb(url));
  const preferred = fullRes.length > 0 ? fullRes : cleaned;

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const url of preferred) {
    const key = imageDedupeKey(url);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(url);
  }
  return unique;
}

function safeDecode(url: string): string {
  try {
    return decodeURIComponent(url);
  } catch {
    return url;
  }
}

/** Collapse full vs thumb variants of the same Kyte asset into one key. */
function imageDedupeKey(url: string): string {
  const decoded = safeDecode(url);
  return decoded
    .replace(/thumb_\d+_/gi, '')
    .replace(/[?&](alt|token)=[^&]*/gi, '')
    .toLowerCase();
}

export function productHoverImage(images: string[] | undefined | null): string | null {
  const normalized = normalizeProductImages(images);
  return normalized.length > 1 ? normalized[1] : null;
}
