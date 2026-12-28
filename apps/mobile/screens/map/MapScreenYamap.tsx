import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import YaMap, { Marker } from 'react-native-yamap';
import { useFocusEffect } from '@react-navigation/native';
import { MapEventModal } from '../../components/MapEventModal';
import ScreenBackground from '../../components/ScreenBackground';
import { StackGlassHeader } from '../../components/StackGlassHeader';
import { useAppTheme } from '../../theme/AppThemeContext';
import { coordsRoughlyEqual } from '../../utils/parseEventCoordinates';
import { parseLatLonCoordinates } from '../../utils/parseEventCoordinates';
import { getYandexMapkitKey } from '../../utils/yandexMapKeys';
import { createMapScreenStyles } from './mapScreenStyles';
import { DEFAULT_CENTER, useMapScreenData } from './useMapScreenData';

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

export default function MapScreenYamap() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMapScreenStyles(theme), [theme.themeId]);
  const mapRef = useRef<YaMap | null>(null);

  const {
    eventCoordinates,
    eventName,
    eventId,
    events,
    loading,
    focusPoint,
    selectedEvent,
    modalVisible,
    openModal,
    closeModal,
  } = useMapScreenData();

  const [mapReady, setMapReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [sdkLoading, setSdkLoading] = useState(true);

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setSdkLoading(true);
      setSdkError(null);
      try {
        await ensureYamapInitialized();
      } catch (e: any) {
        if (!cancelled) {
          setSdkError(e?.message || 'Не удалось инициализировать Яндекс.Карты');
        }
      } finally {
        if (!cancelled) setSdkLoading(false);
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

  if (loading || sdkLoading || sdkError) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Карта" />
          <View style={[styles.fill, styles.centered]}>
            {loading || sdkLoading ? (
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
                  const match = events.find((e) =>
                    coordsRoughlyEqual(e.coordinates, eventCoordinates),
                  );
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
          onClose={closeModal}
        />
      </View>
    </ScreenBackground>
  );
}
