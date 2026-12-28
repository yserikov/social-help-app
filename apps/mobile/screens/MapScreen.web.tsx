import React, { useCallback, useMemo, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import YandexWebMap, { type YandexMapMarker } from '../components/YandexWebMap';
import { MapEventModal } from '../components/MapEventModal';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { coordsRoughlyEqual, parseLatLonCoordinates } from '../utils/parseEventCoordinates';
import { getYandexJsApiKey } from '../utils/yandexMapKeys';
import { DEFAULT_CENTER, useMapScreenData, type MapRouteParams } from './map/useMapScreenData';

const ZOOM_EVENT = 15;
const ZOOM_REGION = 10;

export default function MapScreen() {
  const route = useRoute<RouteProp<MapRouteParams, 'Map'>>();
  const { eventCoordinates, eventName, eventId } = route.params || {};
  const theme = useAppTheme();
  const styles = useMemo(() => createMapStyles(theme), [theme.themeId]);

  const {
    events,
    loading,
    focusPoint,
    selectedEvent,
    modalVisible,
    openModal,
    closeModal,
  } = useMapScreenData();

  const [mapCenter, setMapCenter] = useState(() => focusPoint || DEFAULT_CENTER);
  const [mapZoom, setMapZoom] = useState(focusPoint ? ZOOM_EVENT : ZOOM_REGION);

  const apiKey = getYandexJsApiKey();

  const markers: YandexMapMarker[] = useMemo(() => {
    const list: YandexMapMarker[] = [];
    for (const event of events) {
      if (!event.coordinates) continue;
      const p = parseLatLonCoordinates(event.coordinates);
      if (!p) continue;
      list.push({ id: event.id, lat: p.lat, lon: p.lon, title: event.name });
    }
    if (
      focusPoint &&
      !events.some((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates))
    ) {
      list.push({
        id: -1,
        lat: focusPoint.lat,
        lon: focusPoint.lon,
        title: eventName || 'Событие',
      });
    }
    return list;
  }, [events, focusPoint, eventCoordinates, eventName]);

  const centerOnFocus = useCallback(() => {
    if (!focusPoint) return;
    setMapCenter(focusPoint);
    setMapZoom(ZOOM_EVENT);
  }, [focusPoint]);

  useFocusEffect(
    useCallback(() => {
      centerOnFocus();
    }, [centerOnFocus]),
  );

  const handleMarkerPress = (id: number) => {
    if (id === -1) {
      openModal({
        id: -1,
        name: eventName || 'Событие',
        coordinates: eventCoordinates,
      });
      return;
    }
    const event = events.find((e) => e.id === id);
    if (event) openModal(event);
  };

  if (!apiKey) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Карта" />
          <View style={styles.centered}>
            <Text style={styles.errorText}>
              Добавьте EXPO_PUBLIC_YANDEX_JSAPI_KEY в apps/mobile/.env и перезапустите Metro.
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
        <View style={styles.mapWrap}>
          {loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={theme.colors.accent} />
            </View>
          ) : (
            <YandexWebMap
              markers={markers}
              center={mapCenter}
              zoom={mapZoom}
              focusZoom={ZOOM_EVENT}
              onMarkerPress={handleMarkerPress}
            />
          )}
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
    centered: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    errorText: {
      color: colors.textSecondary,
      textAlign: 'center',
      fontSize: 15,
      lineHeight: 22,
    },
  });
}
