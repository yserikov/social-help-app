import { API_URL } from '../api/api';

/** Полный URL картинки события (как на списке событий). */
export function buildEventImageUrl(img?: string | null): string | null {
  if (img == null || typeof img !== 'string') return null;
  const t = img.trim();
  if (!t) return null;
  if (t.startsWith('http')) return t;
  const base = API_URL.replace(/\/+$/, '');
  const path = t.startsWith('/') ? t : `/${t}`;
  return `${base}${path}`;
}
