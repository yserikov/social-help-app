/** Строка координат из бэкенда: `"широта,долгота"` (как в CreateEventScreen). */

export function parseLatLonCoordinates(raw?: string | null): { lat: number; lon: number } | null {
  if (raw == null || typeof raw !== 'string') return null;
  const parts = raw.split(',').map((p) => parseFloat(p.trim()));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return null;
  return { lat: parts[0], lon: parts[1] };
}

/** Сравнение строк координат с допуском (пробелы и мелкие расхождения в числах). */
export function coordsRoughlyEqual(
  a?: string | null,
  b?: string | null,
  eps = 1e-4,
): boolean {
  const pa = parseLatLonCoordinates(a);
  const pb = parseLatLonCoordinates(b);
  if (!pa || !pb) return false;
  return Math.abs(pa.lat - pb.lat) < eps && Math.abs(pa.lon - pb.lon) < eps;
}
