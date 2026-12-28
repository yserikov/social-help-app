import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { getEvents } from '../../api/api';
import { parseLatLonCoordinates } from '../../utils/parseEventCoordinates';

export type MapRouteParams = {
  Map: { eventCoordinates?: string; eventName?: string; eventId?: number };
};

export interface MapEvent {
  id: number;
  name: string;
  description?: string;
  coordinates?: string;
  img_link?: string;
  address?: string;
  date_time?: string;
}

export const DEFAULT_CENTER = { lat: 55.751244, lon: 37.618423 };

export function useMapScreenData() {
  const route = useRoute<RouteProp<MapRouteParams, 'Map'>>();
  const { eventCoordinates, eventName, eventId } = route.params || {};

  const [events, setEvents] = useState<MapEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<MapEvent | null>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const focusPoint = useMemo(() => parseLatLonCoordinates(eventCoordinates), [eventCoordinates]);

  const fetchEvents = useCallback(async () => {
    try {
      const data = await getEvents({ limit: 120, offset: 0 });
      setEvents(Array.isArray(data?.events) ? data.events : []);
    } catch (error: any) {
      console.error('Не удалось загрузить события:', error?.message || error);
      Alert.alert('Ошибка', 'Не удалось загрузить события.');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      await fetchEvents();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchEvents]);

  const openModal = (event: MapEvent) => {
    setSelectedEvent(event);
    setModalVisible(true);
  };

  const closeModal = () => setModalVisible(false);

  return {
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
  };
}

/** Широта/долгота дельты для react-native-maps по уровню zoom. */
export function regionDeltaFromZoom(zoom: number): { latitudeDelta: number; longitudeDelta: number } {
  const latitudeDelta = 360 / Math.pow(2, zoom);
  return { latitudeDelta, longitudeDelta: latitudeDelta * 1.4 };
}
