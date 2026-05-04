import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Alert, Text, Pressable, ScrollView } from 'react-native';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { getEvents } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { coordsRoughlyEqual, parseLatLonCoordinates } from '../utils/parseEventCoordinates';
import { getYandexJsApiKey } from '../utils/yandexMapKeys';
import { escapeBalloonHtml, formatPlacemarkHint, placemarkBodyHtml } from '../utils/mapPlacemarkText';
import { MapEventModal } from '../components/MapEventModal';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';

type MapRouteParams = {
  Map: { eventCoordinates?: string; eventName?: string; eventId?: number };
};

interface Event {
  id: number;
  name: string;
  description?: string;
  coordinates?: string;
  img_link?: string;
  address?: string;
  date_time?: string;
}

const DEFAULT_CENTER: [number, number] = [55.751244, 37.618423];

function loadYandexMaps(apiKey: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const w = window as Window & { ymaps?: { ready: (cb: () => void) => void } };
    if (w.ymaps) {
      w.ymaps.ready(() => resolve());
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>('script[data-yandex-maps-api="1"]');
    if (existing) {
      const done = () => w.ymaps?.ready(() => resolve());
      if (w.ymaps) done();
      else existing.addEventListener('load', done);
      existing.addEventListener('error', () => reject(new Error('Yandex Maps script')));
      return;
    }
    const script = document.createElement('script');
    script.dataset.yandexMapsApi = '1';
    script.async = true;
    script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}&lang=ru_RU`;
    script.onload = () => {
      w.ymaps?.ready(() => resolve());
    };
    script.onerror = () => reject(new Error('Не удалось загрузить Яндекс.Карты'));
    document.head.appendChild(script);
  });
}

export default function MapScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMapWebStyles(theme), [theme.themeId]);
  const route = useRoute<RouteProp<MapRouteParams, 'Map'>>();
  const { eventCoordinates, eventName, eventId } = route.params || {};

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<{ destroy: () => void } | null>(null);

  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const focusPoint = useMemo(() => parseLatLonCoordinates(eventCoordinates), [eventCoordinates]);

  const fetchEvents = async () => {
    try {
      const data = await getEvents({ limit: 120, offset: 0 });
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (e: any) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось загрузить события.');
    }
  };

  const buildMap = useCallback(() => {
    const el = mapContainerRef.current;
    const ymaps = (window as Window & { ymaps?: any }).ymaps;
    if (!el || !ymaps) return;

    mapInstanceRef.current?.destroy();
    mapInstanceRef.current = null;

    const center: [number, number] = focusPoint
      ? [focusPoint.lat, focusPoint.lon]
      : DEFAULT_CENTER;
    const zoom = focusPoint ? 15 : 10;

    const map = new ymaps.Map(
      el,
      {
        center,
        zoom,
        controls: ['zoomControl', 'fullscreenControl'],
      },
      { suppressMapOpenBlock: true },
    );

    const openFor = (ev: Event, coords: { lat: number; lon: number }) => {
      const placemark = new ymaps.Placemark(
        [coords.lat, coords.lon],
        {
          balloonContentHeader: escapeBalloonHtml(ev.name || 'Событие'),
          balloonContentBody: placemarkBodyHtml(ev),
          hintContent: formatPlacemarkHint(ev),
        },
        { preset: 'islands#blueDotIcon' },
      );
      placemark.events.add('click', () => {
        setSelectedEvent(ev);
        setModalVisible(true);
      });
      map.geoObjects.add(placemark);
    };

    events.forEach((ev) => {
      if (!ev.coordinates) return;
      const p = parseLatLonCoordinates(ev.coordinates);
      if (!p) return;
      openFor(ev, p);
    });

    if (focusPoint && !events.some((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates))) {
      const match = events.find((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates));
      openFor(
        match ?? {
          id: -1,
          name: eventName || 'Событие',
          coordinates: eventCoordinates,
        },
        focusPoint,
      );
    }

    mapInstanceRef.current = map;
  }, [events, focusPoint, eventCoordinates, eventName]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      const key = getYandexJsApiKey();
      if (!key) {
        setError(
          'Добавьте в .env EXPO_PUBLIC_YANDEX_JSAPI_KEY (ключ «JavaScript API и HTTP Геокодер»). Для нативных сборок отдельно нужен EXPO_PUBLIC_YANDEX_MAPKIT_KEY.',
        );
        setLoading(false);
        return;
      }
      try {
        await fetchEvents();
        await loadYandexMaps(key);
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Ошибка карты');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      mapInstanceRef.current?.destroy();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (loading || error) return undefined;
    const frame = requestAnimationFrame(() => buildMap());
    return () => {
      cancelAnimationFrame(frame);
      mapInstanceRef.current?.destroy();
      mapInstanceRef.current = null;
    };
  }, [loading, error, events, buildMap]);

  useFocusEffect(
    useCallback(() => {
      if (!loading && !error) {
        requestAnimationFrame(() => buildMap());
      }
    }, [loading, error, buildMap]),
  );

  const openModal = (event: Event) => {
    setSelectedEvent(event);
    setModalVisible(true);
  };

  if (loading) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Карта" />
          <View style={[styles.fill, styles.centered]}>
            <ActivityIndicator size="large" color={theme.colors.accent} />
          </View>
        </View>
      </ScreenBackground>
    );
  }

  if (error) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Карта" />
          <View style={[styles.fill, styles.centered, { padding: 20 }]}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.hint}>
              В кабинете developer.tech.yandex.ru для ключа JS API укажите ограничение по HTTP Referer (например
              http://localhost:8081/* для Expo web).
            </Text>
          </View>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
    <View style={styles.pageShell}>
      <StackGlassHeader title="Карта" />
      <ScrollView style={styles.fill} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
      {/* HTML-контейнер для API Яндекс.Карт 2.1 (web) */}
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: 420,
          borderRadius: theme.radii.card,
          overflow: 'hidden',
          marginLeft: 16,
          marginRight: 16,
          maxWidth: 'calc(100% - 32px)',
          marginBottom: 0,
          alignSelf: 'center',
        }}
      />

      <View style={[theme.glassCard, styles.listHint]}>
        <Text style={styles.listHintText}>
          Метки на карте; нажмите метку для описания. Событие из карточки центрируется автоматически.
        </Text>
        {events.slice(0, 8).map((ev) => (
          <Pressable key={ev.id} style={styles.listRow} onPress={() => openModal(ev)}>
            <Text style={styles.listRowTitle} numberOfLines={1}>
              {ev.name}
            </Text>
          </Pressable>
        ))}
      </View>
      </ScrollView>

      <MapEventModal
        visible={modalVisible}
        event={selectedEvent}
        detailEventId={eventId}
        onClose={() => setModalVisible(false)}
      />
    </View>
    </ScreenBackground>
  );
}

function createMapWebStyles({ colors }: AppTheme) {
  return StyleSheet.create({
  pageShell: {
    flex: 1,
    minHeight: 0,
  },
  fill: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 120,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  listHint: {
    margin: 16,
    marginTop: 12,
    padding: 14,
  },
  listHintText: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 10,
  },
  listRow: {
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.divider,
  },
  listRowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accentDeep,
  },
  errorText: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 12,
  },
  hint: {
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
});
}
