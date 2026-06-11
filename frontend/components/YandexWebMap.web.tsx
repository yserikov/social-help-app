import React, { createElement, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { loadYandexMaps } from '../utils/loadYandexMaps';
import { getYandexJsApiKey } from '../utils/yandexMapKeys';

export type YandexMapMarker = {
  id: number;
  lat: number;
  lon: number;
  title: string;
};

type Props = {
  markers: YandexMapMarker[];
  center: { lat: number; lon: number };
  zoom: number;
  focusZoom?: number;
  onMarkerPress?: (id: number) => void;
};

export default function YandexWebMap({
  markers,
  center,
  zoom,
  focusZoom = 15,
  onMarkerPress,
}: Props) {
  const divRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<InstanceType<NonNullable<typeof window.ymaps>['Map']> | null>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const host = divRef.current;
      if (!host) return;

      try {
        const ymaps = await loadYandexMaps(getYandexJsApiKey());
        if (cancelled) return;

        const map = new ymaps.Map(
          host,
          { center: [center.lat, center.lon], zoom, controls: ['zoomControl', 'geolocationControl'] },
          { suppressMapOpenBlock: true },
        );
        mapRef.current = map;
        readyRef.current = true;
      } catch (e) {
        console.error('YandexWebMap init:', e);
      }
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      mapRef.current?.destroy();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!readyRef.current || !mapRef.current) return;
    mapRef.current.setCenter([center.lat, center.lon], zoom);
  }, [center.lat, center.lon, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!readyRef.current || !map || !window.ymaps) return;

    map.geoObjects.removeAll();

    markers.forEach((m) => {
      const placemark = new window.ymaps!.Placemark(
        [m.lat, m.lon],
        { hintContent: m.title, balloonContent: m.title },
        { preset: 'islands#blueCircleDotIcon' },
      );
      if (onMarkerPress) {
        placemark.events.add('click', () => onMarkerPress(m.id));
      }
      map.geoObjects.add(placemark);
    });
  }, [markers, onMarkerPress]);

  return (
    <View style={styles.wrap} collapsable={false}>
      {createElement('div', {
        ref: divRef,
        style: {
          width: '100%',
          height: '100%',
          minHeight: 320,
          flex: 1,
        },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 0,
    width: '100%',
  },
});
