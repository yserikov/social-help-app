import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Alert, Text } from 'react-native';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import YaMap, { Marker } from 'react-native-yamap';
import { getEvents } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { coordsRoughlyEqual, parseLatLonCoordinates } from '../utils/parseEventCoordinates';
import { getYandexMapkitKey } from '../utils/yandexMapKeys';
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

const DEFAULT_CENTER = { lat: 55.751244, lon: 37.618423 };
const ZOOM_EVENT = 15;
const ZOOM_REGION = 10;

let yamapInitPromise: Promise<void> | null = null;

function ensureYamapInitialized(): Promise<void> {
  const key = getYandexMapkitKey();
  if (!key) {
    return Promise.reject(new Error('Не задан EXPO_PUBLIC_YANDEX_MAPKIT_KEY (ключ MapKit)'));
  }
  if (!yamapInitPromise) {
    yamapInitPromise = YaMap.init(key).catch((e) => {
      yamapInitPromise = null;
      throw e;
    });
  }
  return yamapInitPromise;
}

export default function MapScreen() {
  const route = useRoute<RouteProp<MapRouteParams, 'Map'>>();
  const { eventCoordinates, eventName, eventId } = route.params || {};
  const theme = useAppTheme();
  const styles = useMemo(() => createMapStyles(theme), [theme.themeId]);

  const mapRef = useRef<YaMap | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const focusPoint = useMemo(() => parseLatLonCoordinates(eventCoordinates), [eventCoordinates]);

  const initialRegion = useMemo(() => {
    const p = focusPoint || DEFAULT_CENTER;
    return {
      lat: p.lat,
      lon: p.lon,
      zoom: focusPoint ? ZOOM_EVENT : ZOOM_REGION,
      azimuth: 0,
      tilt: 0,
    };
  }, [focusPoint]);

  const fetchEvents = async () => {
    try {
      const data = await getEvents({ limit: 120, offset: 0 });
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (error: any) {
      console.error('Не удалось загрузить события:', error?.message || error);
      Alert.alert('Ошибка', 'Не удалось загрузить события.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setSdkError(null);
      try {
        await ensureYamapInitialized();
        await fetchEvents();
      } catch (e: any) {
        if (!cancelled) {
          setSdkError(e?.message || 'Не удалось инициализировать Яндекс.Карты');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const centerOnFocus = useCallback(() => {
    if (!mapReady || !focusPoint || !mapRef.current) return;
    mapRef.current.setCenter(
      { lat: focusPoint.lat, lon: focusPoint.lon, zoom: ZOOM_EVENT },
      ZOOM_EVENT,
      0,
      0,
      0,
    );
  }, [mapReady, focusPoint]);

  useEffect(() => {
    centerOnFocus();
  }, [centerOnFocus]);

  useFocusEffect(
    useCallback(() => {
      centerOnFocus();
    }, [centerOnFocus]),
  );

  const openModal = (event: Event) => {
    setSelectedEvent(event);
    setModalVisible(true);
  };

  if (loading || sdkError) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Карта" />
          <View style={[styles.fill, styles.centered]}>
            {loading ? (
              <ActivityIndicator size="large" color={theme.colors.accent} />
            ) : (
              <Text style={styles.errorText}>{sdkError}</Text>
            )}
          </View>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
    <View style={styles.pageShell}>
      <StackGlassHeader title="Карта" />
      <View style={styles.mapWrap}>
      <YaMap
        ref={(r) => {
          mapRef.current = r;
        }}
        style={styles.map}
        initialRegion={initialRegion}
        showUserPosition={false}
        followUser={false}
        onMapLoaded={() => setMapReady(true)}
      >
        {events.map((event) => {
          if (!event.coordinates) return null;
          const parsed = parseLatLonCoordinates(event.coordinates);
          if (!parsed) return null;
          return (
            <Marker
              key={event.id}
              point={{ lat: parsed.lat, lon: parsed.lon }}
              onPress={() => openModal(event)}
            />
          );
        })}
        {focusPoint &&
        !events.some((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates)) ? (
          <Marker
            key="route-focus"
            point={{ lat: focusPoint.lat, lon: focusPoint.lon }}
            onPress={() => {
              const match = events.find((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates));
              openModal(
                match ?? {
                  id: -1,
                  name: eventName || 'Событие',
                  coordinates: eventCoordinates,
                },
              );
            }}
          />
        ) : null}
      </YaMap>
      </View>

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

function createMapStyles({ colors }: AppTheme) {
  return StyleSheet.create({
  pageShell: {
    flex: 1,
    minHeight: 0,
  },
  mapWrap: {
    flex: 1,
    minHeight: 0,
  },
  fill: {
    flex: 1,
    minHeight: 0,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorText: {
    color: colors.textSecondary,
    textAlign: 'center',
    fontSize: 15,
  },
  map: {
    flex: 1,
  },
});
}
