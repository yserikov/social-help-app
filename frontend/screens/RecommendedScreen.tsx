import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import Icon, { Icons } from '../components/Icons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';

import {
  getRecommendedEvents,
  getRespondedEvents,
  getFavorites,
  addFavorite,
  removeFavorite,
  createJoinRequest,
  API_URL,
} from '../api/api';

interface EventItem {
  id: number;
  name: string;
  description?: string;
  date_time: string;
  img_link?: string;
  coordinates?: string;
  address?: string;
  max_participants?: number;
  creator_id?: number;
  created_at?: string;
}

type RootStackParamList = {
  EventDetail: { item: EventItem };
  Map: { eventCoordinates: string; eventName: string };
};

type NavigationProp = StackNavigationProp<RootStackParamList>;

const buildImageUrl = (img?: string) => {
  if (!img) return 'https://via.placeholder.com/300x150';
  if (img.startsWith('http')) return img;
  const base = API_URL.replace(/\/+$/, '');
  const path = img.startsWith('/') ? img : `/${img}`;
  return `${base}${path}`;
};

export default function RecommendedScreen() {
  const navigation = useNavigation<NavigationProp>();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [respondedSet, setRespondedSet] = useState<Set<number>>(new Set());
  const [pendingSet, setPendingSet] = useState<Set<number>>(new Set());
  const [favoriteSet, setFavoriteSet] = useState<Set<number>>(new Set());

  const loadData = async () => {
    try {
      const [data, resp, favs] = await Promise.all([
        getRecommendedEvents({ offset: 0, limit: 30 }),
        getRespondedEvents(),
        getFavorites(),
      ]);

      setEvents(data?.events || []);
      setRespondedSet(new Set((resp || []).map((e: any) => e.id)));
      setFavoriteSet(new Set((favs || []).map((e: any) => e.id)));
    } catch (err) {
      console.error(err);
      Alert.alert('Ошибка', 'Не удалось загрузить рекомендации');
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadData();
      setLoading(false);
    })();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const toggleFavorite = async (id: number) => {
    try {
      if (favoriteSet.has(id)) {
        await removeFavorite(id);
        setFavoriteSet(prev => {
          const s = new Set(prev);
          s.delete(id);
          return s;
        });
      } else {
        await addFavorite(id);
        setFavoriteSet(prev => {
          const s = new Set(prev);
          s.add(id);
          return s;
        });
      }
    } catch {
      Alert.alert('Ошибка', 'Не удалось изменить избранное');
    }
  };

  const handleJoinRequest = async (eventId: number) => {
    try {
      if (respondedSet.has(eventId)) {
        Alert.alert('Вы уже участник', 'Вы уже приняты в это событие');
        return;
      }
      if (pendingSet.has(eventId)) {
        Alert.alert('Заявка уже отправлена', 'Ожидайте решения создателя');
        return;
      }

      const token = await AsyncStorage.getItem('token');
      if (!token) {
        Alert.alert('Ошибка', 'Токен не найден. Войдите заново.');
        return;
      }

      await createJoinRequest(eventId, token);

      setPendingSet(prev => {
        const s = new Set(prev);
        s.add(eventId);
        return s;
      });

      Alert.alert('Заявка отправлена', 'Создателю события отправлено уведомление');
    } catch (e: any) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось отправить заявку');
    }
  };

  const openEventDetail = (item: EventItem) => {
    navigation.navigate('EventDetail', { item });
  };

  const renderItem = ({ item }: { item: EventItem }) => {
    const favorited = favoriteSet.has(item.id);
    const responded = respondedSet.has(item.id);
    const pending = pendingSet.has(item.id);

    const uri = buildImageUrl(item.img_link);

    const buttonText = responded ? 'Участник' : pending ? 'Отправлено' : 'Откликнуться';
    const buttonDisabled = responded || pending;

    return (
      <TouchableOpacity style={styles.card} onPress={() => openEventDetail(item)} activeOpacity={0.7}>
        <Image source={{ uri }} style={styles.image} />

        <TouchableOpacity
          style={styles.favoriteBtn}
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite(item.id);
          }}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons
            name={favorited ? 'heart' : 'heart-outline'}
            color={favorited ? '#ff3b30' : '#fff'}
            size={24}
          />
        </TouchableOpacity>

        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2}>{item.name}</Text>

          {item.description ? (
            <Text style={styles.desc} numberOfLines={2}>{item.description}</Text>
          ) : null}

          {item.address && (
            <View style={styles.locationRow}>
              <Icon type={Icons.Feather} name="map-pin" color="#8e8e93" size={12} />
              <Text style={styles.locationText} numberOfLines={1}>{item.address}</Text>
            </View>
          )}

          <View style={styles.dateRow}>
            <Icon type={Icons.Feather} name="calendar" color="#007bff" size={12} />
            <Text style={styles.dateText}>
              {new Date(item.date_time).toLocaleString('ru-RU', {
                day: 'numeric',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.joinButton,
              buttonDisabled ? styles.joinButtonDisabled : styles.joinButtonActive,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              if (!buttonDisabled) handleJoinRequest(item.id);
            }}
            activeOpacity={0.7}
            disabled={buttonDisabled}
          >
            <Text style={styles.joinButtonText}>{buttonText}</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && events.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#007bff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.bgBlob, styles.bgBlobBlue]} />
      <View style={[styles.bgBlob, styles.bgBlobPink]} />
      <View style={[styles.bgBlob, styles.bgBlobPeach]} />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="chevron-left" color="#0b3a5b" size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Рекомендации</Text>
        </View>
        <View style={styles.headerActions} />
      </View>

      {events.length > 0 && (
        <View style={styles.counterContainer}>
          <Text style={styles.counterText}>
            {events.length} {events.length === 1 ? 'событие' : events.length < 5 ? 'события' : 'событий'}
          </Text>
        </View>
      )}

      <FlatList
        data={events}
        keyExtractor={(it) => it.id.toString()}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, events.length === 0 && styles.listEmpty]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#007bff" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Text style={styles.emptyIcon}>✨</Text>
            </View>
            <Text style={styles.emptyTitle}>Пока нет рекомендаций</Text>
            <Text style={styles.emptyText}>
              Выберите интересы в профиле и посмотрите несколько событий — и мы начнём рекомендовать.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#eaf3ff', overflow: 'hidden' },

  bgBlob: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.55,
  },
  bgBlobBlue: {
    width: 320,
    height: 320,
    top: -120,
    left: -100,
    backgroundColor: '#9cd3ff',
  },
  bgBlobPink: {
    width: 360,
    height: 360,
    right: -110,
    bottom: -120,
    backgroundColor: '#bcd9ff',
  },
  bgBlobPeach: {
    width: 220,
    height: 220,
    left: -80,
    bottom: 120,
    backgroundColor: '#cfeaff',
    opacity: 0.5,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  headerTitle: { fontSize: 25, fontWeight: '800', color: '#0b3a5b' },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 34,
  },
  headerIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    marginRight: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  counterContainer: {
    marginHorizontal: 14,
    marginTop: 10,
    marginBottom: 2,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.58)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  counterText: { fontSize: 12, color: '#4f7c98', textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '600' },

  list: { paddingHorizontal: 12, paddingBottom: 20, paddingTop: 8 },
  listEmpty: { flexGrow: 1, justifyContent: 'center' },
  row: { justifyContent: 'space-between' },

  card: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    overflow: 'hidden',
    width: '48%',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 22,
    elevation: 4,
  },
  image: { width: '100%', height: 120, backgroundColor: '#e5e5ea' },

  favoriteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },

  cardContent: { padding: 12 },
  title: { fontSize: 16, fontWeight: '700', color: '#0b3a5b', marginBottom: 6, lineHeight: 20 },
  desc: { fontSize: 13, color: '#4f7c98', marginBottom: 8, lineHeight: 18 },

  locationRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  locationText: { fontSize: 12, color: '#4f7c98', marginLeft: 4, flex: 1 },

  dateRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  dateText: { fontSize: 12, color: '#007bff', marginLeft: 4, fontWeight: '500' },

  joinButton: { paddingVertical: 8, borderRadius: 12, alignItems: 'center' },
  joinButtonActive: { backgroundColor: '#168bd6' },
  joinButtonDisabled: { backgroundColor: 'rgba(203, 223, 238, 0.95)' },
  joinButtonText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 },
  emptyIconContainer: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: 20,
  },
  emptyIcon: { fontSize: 48 },
  emptyTitle: { fontSize: 24, fontWeight: '700', color: '#0b3a5b', marginBottom: 8 },
  emptyText: { fontSize: 15, color: '#4f7c98', textAlign: 'center' },
});
