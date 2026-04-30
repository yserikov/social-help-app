import React, { useMemo } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

import { API_URL } from '../api/api';
import type { RootStackParamList } from '../App';

type RouteT = RouteProp<RootStackParamList, 'MyEventDetail'>;

type EventItem = {
  id: number;
  name: string;
  description?: string;
  date_time: string;
  img_link?: string;
  coordinates?: string;
  address?: string;
  max_participants?: number;
  creator_id?: number;
};

const joinApiUrl = (path: string) => {
  const base = API_URL.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
};

export default function MyEventDetailScreen() {
  const route = useRoute<RouteT>();
  const navigation = useNavigation<any>();
  const item = route.params.item as EventItem;

  const eventImageUri = useMemo(() => {
    if (!item.img_link) return 'https://via.placeholder.com/400x250';
    return item.img_link.startsWith('http') ? item.img_link : joinApiUrl(item.img_link);
  }, [item.img_link]);

  const dateStr = useMemo(() => {
    return new Date(item.date_time).toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [item.date_time]);

  const onEdit = () => {
    Alert.alert('Редактирование', 'Пока что заглушка 🙂');
  };

  const onArchive = () => {
    Alert.alert('Архив', 'Пока что заглушка 🙂');
  };

  const onShowOnMap = () => {
    if (!item.coordinates) {
      Alert.alert('Координаты отсутствуют', 'Невозможно показать это событие на карте.');
      return;
    }
    navigation.navigate('Map', { eventCoordinates: item.coordinates, eventName: item.name });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image source={{ uri: eventImageUri }} style={styles.image} />

      <View style={styles.header}>
        <Text style={styles.title}>{item.name}</Text>
      </View>

      <View style={styles.infoRow}>
        <MaterialCommunityIcons name="calendar" size={16} color="#666" />
        <Text style={styles.infoText}>{dateStr}</Text>
      </View>

      {item.address ? (
        <View style={styles.infoRow}>
          <MaterialCommunityIcons name="map-marker-outline" size={16} color="#666" />
          <Text style={[styles.infoText, { flex: 1 }]}>{item.address}</Text>
        </View>
      ) : null}

      {item.max_participants ? (
        <View style={styles.infoRow}>
          <MaterialCommunityIcons name="account-group-outline" size={16} color="#666" />
          <Text style={styles.infoText}>Максимум участников: {item.max_participants}</Text>
        </View>
      ) : null}

      {item.description ? (
        <View style={styles.descriptionContainer}>
          <Text style={styles.descriptionTitle}>Описание</Text>
          <Text style={styles.description}>{item.description}</Text>
        </View>
      ) : null}

      <View style={styles.buttonsContainer}>
        <TouchableOpacity style={[styles.actionButton, styles.mapButton]} onPress={onShowOnMap}>
          <Text style={styles.actionButtonText}>Показать на карте</Text>
        </TouchableOpacity>

        <View style={styles.rowButtons}>
          <TouchableOpacity style={[styles.actionButton, styles.editButton]} onPress={onEdit}>
            <Text style={styles.actionButtonText}>Редактировать</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.actionButton, styles.archiveButton]} onPress={onArchive}>
            <Text style={styles.actionButtonText}>В архив</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingBottom: 40, backgroundColor: '#fff' },

  image: { width: '100%', height: 250, backgroundColor: '#eee' },

  header: {
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 8,
  },
  title: { fontSize: 22, fontWeight: 'bold', color: '#111' },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 10,
  },
  infoText: { color: '#333', fontSize: 14 },

  descriptionContainer: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  descriptionTitle: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 6 },
  description: { fontSize: 14, color: '#444', lineHeight: 20 },

  buttonsContainer: { paddingHorizontal: 16, marginTop: 14, gap: 12 },

  actionButton: { paddingVertical: 12, borderRadius: 10, alignItems: 'center', flex: 1 },
  actionButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  mapButton: { backgroundColor: '#007bff' },

  rowButtons: { flexDirection: 'row', gap: 12 },

  editButton: { backgroundColor: '#6c757d' },
  archiveButton: { backgroundColor: '#dc3545' },
});
