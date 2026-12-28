/** Текст для балуна/подсказки метки на карте — всегда непустой. */

export type PlacemarkEventFields = {
  name: string;
  description?: string | null;
  address?: string | null;
  date_time?: string | number | null;
  coordinates?: string | null;
};

function normalizeDateTimeInput(raw: unknown): string | null {
  if (raw == null) return null;
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number' && Number.isFinite(raw)) return new Date(raw).toISOString();
  return null;
}

export function escapeBalloonHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Основной текст балуна (можно передать в balloonContentBody с заменой переносов на &lt;br/&gt;). */
export function formatPlacemarkBody(ev: PlacemarkEventFields): string {
  const d = typeof ev.description === 'string' ? ev.description.trim() : '';
  if (d) return d;

  const addr = typeof ev.address === 'string' ? ev.address.trim() : '';
  if (addr) return addr;

  const dtStr = normalizeDateTimeInput(ev.date_time);
  if (dtStr) {
    try {
      const when = new Date(dtStr).toLocaleString('ru-RU', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      return `Дата и время: ${when}`;
    } catch {
      /* fallthrough */
    }
  }

  const c = typeof ev.coordinates === 'string' ? ev.coordinates.trim() : '';
  if (c) {
    return `Точка на карте (${c.replace(/\s/g, '')}). Нажмите, чтобы открыть карточку.`;
  }

  return `«${ev.name.trim() || 'Событие'}». Нажмите, чтобы открыть подробности.`;
}

/** Короткая подсказка при наведении (hint). */
export function formatPlacemarkHint(ev: PlacemarkEventFields): string {
  const body = formatPlacemarkBody(ev);
  const name = (ev.name || 'Событие').trim();
  if (body.length <= 72) return body;
  return `${name} — ${body.slice(0, 56).trim()}…`;
}

/** HTML для Яндекс.Карт 2.1 (балун). */
export function placemarkBodyHtml(ev: PlacemarkEventFields): string {
  return escapeBalloonHtml(formatPlacemarkBody(ev)).replace(/\n/g, '<br/>');
}
