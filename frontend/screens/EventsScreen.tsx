import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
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
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { liquidGlassWebBlur } from '../components/LiquidGlass';
import ScreenBackground from '../components/ScreenBackground';
import {
  getEvents,
  getRespondedEvents,
  getPendingJoinEventIds,
  getFavorites,
  addFavorite,
  removeFavorite,
  createJoinRequest,
  withdrawJoinRequest,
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
  const theme = useAppTheme();
  const styles = useMemo(() => createEventsStyles(theme), [theme.themeId]);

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
      const [data, resp, favs, pendingIds] = await Promise.all([
        getEvents({ search: searchQuery, date_filter: dateFilter }),
        getRespondedEvents(),
        getFavorites(),
        getPendingJoinEventIds(),
      ]);

      setEvents(data?.events || []);
      setRespondedSet(new Set((resp || []).map((e: any) => e.id)));
      setFavoriteSet(new Set((favs || []).map((e: any) => e.id)));
      setPendingSet(new Set(pendingIds || []));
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

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const [resp, favs, pendingIds] = await Promise.all([
            getRespondedEvents(),
            getFavorites(),
            getPendingJoinEventIds(),
          ]);
          setRespondedSet(new Set((resp || []).map((e: any) => e.id)));
          setFavoriteSet(new Set((favs || []).map((e: any) => e.id)));
          setPendingSet(new Set(pendingIds || []));
        } catch (err) {
          console.warn(err);
        }
      })();
    }, [])
  );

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

      const token = await AsyncStorage.getItem('token');
      if (!token) {
        Alert.alert('Ошибка', 'Токен не найден. Войдите заново.');
        return;
      }

      if (pendingSet.has(eventId)) {
        await withdrawJoinRequest(eventId, token);
        setPendingSet((prev) => {
          const s = new Set(prev);
          s.delete(eventId);
          return s;
        });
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
      const msg = pendingSet.has(eventId) ? 'Не удалось отозвать заявку' : 'Не удалось отправить заявку';
      Alert.alert('Ошибка', msg);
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
            color={favorited ? theme.colors.danger : theme.colors.textPrimary}
            size={24}
          />
        </TouchableOpacity>

        <View style={styles.cardContent}>
          <View style={styles.cardTop}>
            <View style={styles.titleSlot}>
              <Text style={styles.title} numberOfLines={2}>
                {item.name}
              </Text>
            </View>

            <View style={styles.descSlot}>
              <Text style={styles.desc} numberOfLines={2}>
                {item.description?.trim() ? item.description : '\u00a0'}
              </Text>
            </View>

            <View style={styles.locationRow}>
              <Icon type={Icons.Feather} name="map-pin" color={theme.colors.textMuted} size={12} />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.address?.trim() ? item.address : ' '}
              </Text>
            </View>

            <View style={styles.dateRow}>
              <Icon type={Icons.Feather} name="calendar" color={theme.colors.accent} size={12} />
              <Text style={styles.dateText}>
                {new Date(item.date_time).toLocaleString('ru-RU', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[
              styles.joinButton,
              responded
                ? styles.joinButtonDisabled
                : pending
                  ? styles.joinButtonDisabled
                  : styles.joinButtonActive,
            ]}
            onPress={(e) => {
              e.stopPropagation();
              if (!responded) handleJoinRequest(item.id);
            }}
            activeOpacity={0.7}
            disabled={responded}
            delayPressIn={90}
          >
            <Text
              style={[
                styles.joinButtonText,
                (responded || pending) && styles.joinButtonTextDisabled,
              ]}
            >
              {buttonText}
            </Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && events.length === 0) {
    return (
      <ScreenBackground>
        <View style={[styles.shell, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <View style={styles.shell}>
      {/* Шапка */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>События</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('Recommended')}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="star" color={theme.colors.textPrimary} size={21} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Notifications')}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="bell" color={theme.colors.textPrimary} size={21} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Поиск и фильтр */}
      <View style={[styles.searchContainer, liquidGlassWebBlur(24)]}>
        <View style={[styles.searchBar, liquidGlassWebBlur(16)]}>
          <Icon type={Icons.Feather} name="search" color={theme.colors.textMuted} size={16} />
          <TextInput
            style={styles.searchInput}
            placeholder="Поиск событий"
            placeholderTextColor={theme.colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} activeOpacity={0.7}>
              <Icon type={Icons.Feather} name="x-circle" color={theme.colors.textMuted} size={16} />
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
            <Icon type={Icons.Feather} name="filter" color={theme.colors.accent} size={20} />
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="search" color={theme.colors.accent} size={52} />
            </View>
            <Text style={styles.emptyTitle}>Событий не найдено</Text>
            <Text style={styles.emptyText}>Попробуйте изменить фильтры поиска</Text>
          </View>
        }
      />
      </View>
    </ScreenBackground>
  );
}

function createEventsStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
  shell: {
    flex: 1,
    minHeight: 0,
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
    color: colors.textPrimary,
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
    backgroundColor: colors.cardGlass,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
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
    marginBottom: 12,
    marginHorizontal: 14,
    borderRadius: 22,
    backgroundColor: colors.cardGlassSearch,
    borderWidth: 1,
    borderColor: colors.borderGlass,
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
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardGlassMid,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    paddingHorizontal: 12,
    height: 40,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
    marginLeft: 8,
  },
  filterButton: {
    width: 40,
    height: 40,
    backgroundColor: colors.cardGlassMid,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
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
    paddingBottom: 140,
    paddingTop: 4,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  row: {
    justifyContent: 'space-between',
    alignItems: 'stretch',
  },

  // Карточки событий
  card: {
    flexDirection: 'column',
    alignSelf: 'stretch',
    backgroundColor: colors.cardGlass,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderGlass,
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
    backgroundColor: colors.imagePlaceholder,
  },
  favoriteBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    padding: 6,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  cardContent: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
    minHeight: 0,
  },
  cardTop: {
    flexGrow: 0,
  },
  /** Две строки заголовка — одинаковая высота у всех карточек */
  titleSlot: {
    minHeight: 44,
    marginBottom: 6,
    justifyContent: 'flex-start',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 20,
  },
  /** Две строки описания — всегда занято место */
  descSlot: {
    minHeight: 36,
    marginBottom: 8,
    justifyContent: 'flex-start',
  },
  desc: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 18,
    marginBottom: 6,
  },
  locationText: {
    fontSize: 12,
    color: colors.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 18,
    marginBottom: 0,
  },
  dateText: {
    fontSize: 12,
    color: colors.accentDeep,
    marginLeft: 4,
    fontWeight: '500',
  },
  joinButton: {
    marginTop: 10,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  joinButtonActive: {
    backgroundColor: colors.accentDeep,
    shadowColor: colors.accentDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 3,
  },
  joinButtonDisabled: {
    backgroundColor: colors.cardGlassMid,
    borderWidth: 1,
    borderColor: colors.borderGlass,
  },
  joinButtonText: {
    color: colors.textOnAccent,
    fontSize: 14,
    fontWeight: '600',
  },
  joinButtonTextDisabled: {
    color: colors.textPrimary,
    fontWeight: '700',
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
    backgroundColor: colors.cardGlassStrong,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
}