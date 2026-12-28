/**
 * Два ключа в кабинете Яндекса:
 * - MapKit → нативные карты (react-native-yamap / YaMap.init)
 * - JavaScript API и HTTP Геокодер → загрузка скрипта api-maps.yandex.ru на web
 */

export function getYandexMapkitKey(): string {
  return (process.env.EXPO_PUBLIC_YANDEX_MAPKIT_KEY || '').trim();
}

/** Ключ для веба (JS API 2.1). Если не задан — пробуем MapKit (редко подходит для обоих). */
export function getYandexJsApiKey(): string {
  const js = (process.env.EXPO_PUBLIC_YANDEX_JSAPI_KEY || '').trim();
  if (js) return js;
  return (process.env.EXPO_PUBLIC_YANDEX_MAPKIT_KEY || '').trim();
}
