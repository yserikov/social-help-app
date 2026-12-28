import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, ActivityIndicator, Platform } from 'react-native';
import MapView, { Marker, PROVIDER_DEFAULT, type Region } from 'react-native-maps';
import { MapErrorBoundary } from '../../components/MapErrorBoundary';
import { useFocusEffect } from '@react-navigation/native';
import { MapEventModal } from '../../components/MapEventModal';
import ScreenBackground from '../../components/ScreenBackground';
import { StackGlassHeader } from '../../components/StackGlassHeader';
import { useAppTheme } from '../../theme/AppThemeContext';
import { coordsRoughlyEqual } from '../../utils/parseEventCoordinates';
import { parseLatLonCoordinates } from '../../utils/parseEventCoordinates';
import { createMapScreenStyles } from './mapScreenStyles';
import {
  DEFAULT_CENTER,
  useMapScreenData,
  regionDeltaFromZoom,
} from './useMapScreenData';

const ZOOM_EVENT = 15;
const ZOOM_REGION = 10;

function regionFromPoint(lat: number, lon: number, zoom: number): Region {
  const { latitudeDelta, longitudeDelta } = regionDeltaFromZoom(zoom);
  return { latitude: lat, longitude: lon, latitudeDelta, longitudeDelta };
}

export default function MapScreenExpoGo() {
  const theme = useAppTheme();
  const styles = useMemo(() => createMapScreenStyles(theme), [theme.themeId]);
  const mapRef = useRef<MapView | null>(null);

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

  const initialRegion = useMemo(() => {
    const p = focusPoint || DEFAULT_CENTER;
    const zoom = focusPoint ? ZOOM_EVENT : ZOOM_REGION;
    return regionFromPoint(p.lat, p.lon, zoom);
  }, [focusPoint]);

  const centerOnFocus = useCallback(() => {
    if (!mapReady || !focusPoint || !mapRef.current) return;
    mapRef.current.animateToRegion(regionFromPoint(focusPoint.lat, focusPoint.lon, ZOOM_EVENT), 400);
  }, [mapReady, focusPoint]);

  useEffect(() => {
    centerOnFocus();
  }, [centerOnFocus]);

  useFocusEffect(
    useCallback(() => {
      centerOnFocus();
    }, [centerOnFocus]),
  );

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

  return (
    <ScreenBackground>
      <View style={styles.pageShell}>
        <StackGlassHeader title="Карта" />
        <View style={styles.mapWrap}>
          <MapErrorBoundary>
          <MapView
            ref={mapRef}
            style={styles.map}
            provider={PROVIDER_DEFAULT}
            initialRegion={initialRegion}
            showsUserLocation={false}
            onMapReady={() => setMapReady(true)}
          >
            {events.map((event) => {
              if (!event.coordinates) return null;
              const parsed = parseLatLonCoordinates(event.coordinates);
              if (!parsed) return null;
              return (
                <Marker
                  key={event.id}
                  coordinate={{ latitude: parsed.lat, longitude: parsed.lon }}
                  title={event.name}
                  onPress={() => openModal(event)}
                />
              );
            })}
            {focusPoint &&
            !events.some((e) => coordsRoughlyEqual(e.coordinates, eventCoordinates)) ? (
              <Marker
                key="route-focus"
                coordinate={{ latitude: focusPoint.lat, longitude: focusPoint.lon }}
                title={eventName || 'Событие'}
                {...(Platform.OS === 'android' ? { pinColor: theme.colors.accentDeep } : {})}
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
          </MapView>
          </MapErrorBoundary>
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
