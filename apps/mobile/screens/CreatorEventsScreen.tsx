import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Icon, { Icons } from '../components/Icons';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';

import type { RootStackParamList } from '../App';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { API_URL, getEvents, getUserById } from '../api/api';

type RouteT = RouteProp<RootStackParamList, 'CreatorEvents'>;

type Creator = {
  id: number;
  username: string;
  email: string;
  avatar_link?: string | null;
  rating?: number;
  points?: number;
};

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
  created_at?: string;
};

const joinApiUrl = (path: string) => {
  const base = API_URL.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
};

const renderStars = (rating: number) => {
  const full = Math.floor(rating);
  const half = rating % 1 !== 0;
  const out: string[] = [];
  for (let i = 1; i <= 5; i++) {
    if (i <= full) out.push('⭐');
    else if (i === full + 1 && half) out.push('⭐');
    else out.push('☆');
  }
  return out.join(' ');
};

export default function CreatorEventsScreen() {
  const route = useRoute<RouteT>();
  const navigation = useNavigation<any>();
  const theme = useAppTheme();
  const styles = useMemo(() => createCreatorStyles(theme), [theme.themeId]);
  const { creatorId, creatorName } = route.params;

  const [creator, setCreator] = useState<Creator | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const creatorAvatarUri = useMemo(() => {
    if (!creator?.avatar_link) return 'https://via.placeholder.com/80';
    return creator.avatar_link.includes('://')
      ? creator.avatar_link
      : joinApiUrl(creator.avatar_link);
  }, [creator?.avatar_link]);

  const headerTitle = useMemo(
    () => (creatorName ? `События: ${creatorName}` : 'Мероприятия организатора'),
    [creatorName]
  );

  const fetchCreator = useCallback(async () => {
    const user = await getUserById(creatorId);
    setCreator(user);
  }, [creatorId]);

  // Пагинация: чтобы не ловить 422 при слишком большом limit
  const fetchAllEventsForCreator = useCallback(async () => {
    const collected: EventItem[] = [];
    let offset = 0;

    const limitsToTry = [100, 50, 20];
    let limitIdx = 0;
    let limit = limitsToTry[limitIdx];

    let total = Infinity;

    while (offset < total) {
      try {
        const data = await getEvents({ search: '', date_filter: 'all', offset, limit });
        const page: EventItem[] = data?.events ?? [];
        total = typeof data?.total === 'number' ? data.total : offset + page.length;

        collected.push(...page.filter((e) => e.creator_id === creatorId));

        offset += limit;
        if (page.length < limit) break;
      } catch (err: any) {
        const status = err?.response?.status;
        if (status === 422 && limitIdx < limitsToTry.length - 1) {
          limitIdx += 1;
          limit = limitsToTry[limitIdx];
          continue;
        }
        throw err;
      }
    }

    setEvents(collected);
  }, [creatorId]);

  const load = useCallback(async () => {
    await Promise.all([fetchCreator(), fetchAllEventsForCreator()]);
  }, [fetchCreator, fetchAllEventsForCreator]);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        await load();
      } catch (e) {
        console.error(e);
        Alert.alert('Ошибка', 'Не удалось загрузить данные');
      } finally {
        setLoading(false);
      }
    })();
  }, [load]);

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      await load();
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось обновить список');
    } finally {
      setRefreshing(false);
    }
  };

  const openEventDetail = (item: EventItem) => {
    navigation.navigate('EventDetail', { item });
  };

  const renderItem = ({ item }: { item: EventItem }) => {
    let uri: string | undefined;
    if (item.img_link) {
      uri = item.img_link.startsWith('http')
        ? item.img_link
        : `${API_URL.replace(/\/$/, '')}${item.img_link}`;
    }

    return (
      <TouchableOpacity
        style={[theme.glassCard, styles.card]}
        onPress={() => openEventDetail(item)}
        activeOpacity={0.7}
      >
        <Image
          source={{ uri: uri || 'https://via.placeholder.com/300x150' }}
          style={styles.image}
        />

        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2} ellipsizeMode="tail">
            {item.name}
          </Text>

          {item.description ? (
            <Text style={styles.desc} numberOfLines={2} ellipsizeMode="tail">
              {item.description}
            </Text>
          ) : null}

          {item.address ? (
            <View style={styles.addressContainer}>
              <Icon type={Icons.Feather} name="map-pin" color={theme.colors.textMuted} size={12} />
              <Text style={styles.address} numberOfLines={2} ellipsizeMode="tail">
                {item.address}
              </Text>
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <ScreenBackground>
        <View style={styles.container}>
          <StackGlassHeader title={headerTitle} />
          <View style={styles.loader}>
            <ActivityIndicator size="large" color={theme.colors.accent} />
          </View>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
    <View style={styles.container}>
      <StackGlassHeader title={headerTitle} />
      {/* Верх: информация о создателе (в стиле filterContainer из EventsScreen) */}
      <View style={[theme.glassCard, styles.creatorHeader]}>
        <Image source={{ uri: creatorAvatarUri }} style={styles.creatorAvatar} />
        <View style={{ flex: 1 }}>
          <Text style={styles.creatorNameText}>
            {creator?.username ?? creatorName ?? `Организатор #${creatorId}`}
          </Text>

          {creator?.rating !== undefined ? (
            <Text style={styles.creatorMeta}>
              {renderStars(creator.rating)}  {creator.rating.toFixed(1)}
            </Text>
          ) : (
            <Text style={styles.creatorMeta}>Рейтинг: нет данных</Text>
          )}

          {creator?.points !== undefined ? (
            <Text style={styles.creatorMeta}>Баллы: {creator.points}</Text>
          ) : null}
        </View>
      </View>

      {/* ✅ Колонки как в EventsScreen */}
      <FlatList
        key="cols-2" // ✅ фикс предупреждения про numColumns
        style={styles.listFlex}
        data={events}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={<Text style={styles.empty}>Событий не найдено</Text>}
      />
    </View>
    </ScreenBackground>
  );
}

function createCreatorStyles({ colors, radii, shadows, typography }: AppTheme) {
  return StyleSheet.create({
  container: { flex: 1, minHeight: 0 },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  creatorHeader: {
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...shadows.soft,
  },
  creatorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.imagePlaceholder,
  },
  creatorNameText: {
    ...typography.cardTitle,
    fontSize: 17,
  },
  creatorMeta: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },

  listFlex: { flex: 1 },
  list: { paddingHorizontal: 12, paddingTop: 8, paddingBottom: 100 },
  row: { justifyContent: 'space-between' },

  card: {
    overflow: 'hidden',
    width: '48%',
    marginBottom: 16,
    height: 260,
  },
  image: {
    width: '100%',
    height: 120,
  },
  cardContent: {
    padding: 10,
    flex: 1,
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
    color: colors.textPrimary,
  },
  desc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginBottom: 6,
  },
  addressContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 4,
    paddingRight: 4,
  },
  address: {
    fontSize: 10,
    color: colors.textMuted,
    marginLeft: 4,
    flex: 1,
    lineHeight: 14,
  },

  empty: {
    textAlign: 'center',
    color: colors.textMuted,
    marginTop: 50,
  },
});
}
