declare global {
  interface Window {
    ymaps?: {
      ready: (cb: () => void) => void;
      Map: new (
        element: HTMLElement,
        state: { center: number[]; zoom: number; controls?: string[] },
        options?: Record<string, unknown>,
      ) => {
        geoObjects: {
          add: (obj: unknown) => void;
          removeAll: () => void;
        };
        setCenter: (center: number[], zoom?: number, options?: Record<string, unknown>) => void;
        destroy: () => void;
      };
      Placemark: new (
        coords: number[],
        properties?: Record<string, unknown>,
        options?: Record<string, unknown>,
      ) => {
        events: { add: (name: string, fn: () => void) => void };
      };
    };
  }
}

let loadPromise: Promise<typeof window.ymaps> | null = null;

export function loadYandexMaps(apiKey: string): Promise<NonNullable<typeof window.ymaps>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Yandex Maps доступны только в браузере'));
  }
  if (!apiKey) {
    return Promise.reject(new Error('Не задан EXPO_PUBLIC_YANDEX_JSAPI_KEY'));
  }
  if (window.ymaps) {
    return new Promise((resolve) => {
      window.ymaps!.ready(() => resolve(window.ymaps!));
    });
  }
  if (!loadPromise) {
    loadPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}&lang=ru_RU`;
      script.async = true;
      script.onload = () => {
        if (!window.ymaps) {
          reject(new Error('Скрипт Яндекс.Карт загружен, но ymaps недоступен'));
          return;
        }
        window.ymaps.ready(() => resolve(window.ymaps!));
      };
      script.onerror = () => reject(new Error('Не удалось загрузить api-maps.yandex.ru'));
      document.head.appendChild(script);
    });
  }
  return loadPromise;
}
