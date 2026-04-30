import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Icon, { Icons } from '../components/Icons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { liquidGlassWebBlur } from '../components/LiquidGlass';

import {
  getEvents,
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
  Recommended: undefined;
  Notifications: undefined;
};

type NavigationProp = StackNavigationProp<RootStackParamList>;

const buildImageUrl = (img?: string) => {
  if (!img) return 'https://via.placeholder.com/300x150';
  if (img.startsWith('http')) return img;
  const base = API_URL.replace(/\/+$/, '');
  const path = img.startsWith('/') ? img : `/${img}`;
  return `${base}${path}`;
};

export default function EventsScreen() {
  const navigation = useNavigation<NavigationProp>();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [respondedSet, setRespondedSet] = useState<Set<number>>(new Set());
  const [pendingSet, setPendingSet] = useState<Set<number>>(new Set());
  const [favoriteSet, setFavoriteSet] = useState<Set<number>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'tomorrow' | 'month'>('all');

  const loadData = async () => {
    try {
      const [data, resp, favs] = await Promise.all([
        getEvents({ search: searchQuery, date_filter: dateFilter }),
        getRespondedEvents(),
        getFavorites(),
      ]);

      setEvents(data?.events || []);
      setRespondedSet(new Set((resp || []).map((e: any) => e.id)));
      setFavoriteSet(new Set((favs || []).map((e: any) => e.id)));
    } catch (err) {
      console.error(err);
      Alert.alert('Ошибка', 'Не удалось загрузить данные');
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadData();
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const data = await getEvents({ search: searchQuery, date_filter: dateFilter });
        setEvents(data?.events || []);
      } catch (err) {
        console.warn(err);
      } finally {
        setLoading(false);
      }
    })();
  }, [searchQuery, dateFilter]);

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
      <TouchableOpacity
        style={styles.card}
        onPress={() => openEventDetail(item)}
        activeOpacity={0.7}
        delayPressIn={90}
      >
        <Image source={{ uri }} style={styles.image} />

        {/* Иконка избранного поверх изображения */}
        <TouchableOpacity
          style={styles.favoriteBtn}
          onPress={(e) => {
            e.stopPropagation();
            toggleFavorite(item.id);
          }}
          activeOpacity={0.8}
          delayPressIn={90}
        >
          <MaterialCommunityIcons
            name={favorited ? 'heart' : 'heart-outline'}
            color={favorited ? '#ff3b30' : '#fff'}
            size={24}
          />
        </TouchableOpacity>

        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2}>
            {item.name}
          </Text>

          {item.description ? (
            <Text style={styles.desc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}

          {item.address && (
            <View style={styles.locationRow}>
              <Icon type={Icons.Feather} name="map-pin" color="#8e8e93" size={12} />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.address}
              </Text>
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
            delayPressIn={90}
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
      <View pointerEvents="none" style={[styles.bgBlob, styles.bgBlobBlue]} />
      <View pointerEvents="none" style={[styles.bgBlob, styles.bgBlobPink]} />
      <View pointerEvents="none" style={[styles.bgBlob, styles.bgBlobPeach]} />

      {/* Шапка */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>События</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Recommended')}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="star" color="#0b3a5b" size={21} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="bell" color="#0b3a5b" size={21} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Поиск и фильтр */}
      <View style={[styles.searchContainer, liquidGlassWebBlur(24)]}>
        <View style={styles.searchGlassHighlight} />

        <View style={[styles.searchBar, liquidGlassWebBlur(16)]}>
          <Icon type={Icons.Feather} name="search" color="#8e8e93" size={16} />
          <TextInput
            style={styles.searchInput}
            placeholder="Поиск событий"
            placeholderTextColor="#8e8e93"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} activeOpacity={0.7}>
              <Icon type={Icons.Feather} name="x-circle" color="#8e8e93" size={16} />
            </TouchableOpacity>
          )}
        </View>

        <View style={[styles.filterButton, liquidGlassWebBlur(16)]}>
          <Picker
            selectedValue={dateFilter}
            style={styles.picker}
            onValueChange={(v) => setDateFilter(v)}
          >
            <Picker.Item label="Все" value="all" />
            <Picker.Item label="Сегодня" value="today" />
            <Picker.Item label="Завтра" value="tomorrow" />
            <Picker.Item label="Месяц" value="month" />
          </Picker>
          <View style={styles.filterButtonContent}>
            <Icon type={Icons.Feather} name="filter" color="#007bff" size={20} />
          </View>
        </View>
      </View>

      <FlatList
        style={styles.listView}
        data={events}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[styles.list, events.length === 0 && styles.listEmpty]}
        showsVerticalScrollIndicator={false}
        scrollEnabled
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#007bff" />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="search" color="#6ea7cf" size={52} />
            </View>
            <Text style={styles.emptyTitle}>Событий не найдено</Text>
            <Text style={styles.emptyText}>Попробуйте изменить фильтры поиска</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eaf3ff',
  },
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

  // Шапка
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#0b3a5b',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
    marginLeft: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  // Поиск и фильтр
  searchContainer: {
    marginTop: 10,
    marginHorizontal: 14,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
    overflow: 'hidden',
  },
  searchGlassHighlight: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.85)',
    opacity: 0.7,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    paddingHorizontal: 12,
    height: 40,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#0d324c',
    marginLeft: 8,
  },
  filterButton: {
    width: 40,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 1,
  },
  filterButtonContent: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
  },
  picker: {
    width: 40,
    height: 36,
    opacity: 0,
    position: 'absolute',
  },

  // Список
  listView: {
    flex: 1,
  },
  list: {
    paddingHorizontal: 12,
    paddingBottom: 130,
    paddingTop: 2,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    justifyContent: 'space-between',
  },

  // Карточки событий
  card: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    overflow: 'hidden',
    width: '48%',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  image: {
    width: '100%',
    height: 120,
    backgroundColor: '#e5e5ea',
  },
  favoriteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  cardContent: {
    padding: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3a5b',
    marginBottom: 6,
    lineHeight: 20,
  },
  desc: {
    fontSize: 13,
    color: '#4f7c98',
    marginBottom: 8,
    lineHeight: 18,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  locationText: {
    fontSize: 12,
    color: '#5a86a3',
    marginLeft: 4,
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateText: {
    fontSize: 12,
    color: '#168bd6',
    marginLeft: 4,
    fontWeight: '500',
  },
  joinButton: {
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  joinButtonActive: {
    backgroundColor: '#168bd6',
    shadowColor: '#168bd6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 3,
  },
  joinButtonDisabled: {
    backgroundColor: 'rgba(203, 223, 238, 0.95)',
  },
  joinButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },

  // Empty state
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0b3a5b',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: '#4f7c98',
    textAlign: 'center',
  },
});