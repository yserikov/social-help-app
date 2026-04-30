import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp, NavigationProp } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Icon, { Icons } from '../components/Icons';

import {
  API_URL,
  getFavorites,
  addFavorite,
  removeFavorite,
  getRespondedEvents,
  respondToEvent,
  unrespondFromEvent,
  getInterests,
  getUserById,
  markEventViewed,
  type Interest,
} from '../api/api';

interface Creator {
  id: number;
  username: string;
  email: string;
  avatar_link?: string | null;
  rating?: number;
  points?: number;
}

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
  creator?: Creator;

  interest_ids?: number[];
  interests?: { id: number; name: string }[];
}

type RootParams = {
  EventDetail: { item: EventItem };
  Map: { eventCoordinates: string; eventName: string };
  CreatorEvents: { creatorId: number; creatorName?: string };
};

type RouteT = RouteProp<RootParams, 'EventDetail'>;

const joinApiUrl = (path: string) => {
  const base = API_URL.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
};

export default function EventDetailScreen() {
  const route = useRoute<RouteT>();
  const navigation = useNavigation<NavigationProp<any>>();
  const { item } = route.params;

  const [responded, setResponded] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [loading, setLoading] = useState(true);

  const [creator, setCreator] = useState<Creator | null>(null);
  const [loadingCreator, setLoadingCreator] = useState(true);

  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [loadingInterests, setLoadingInterests] = useState(false);

  // ✅ 1) фиксируем "просмотр" при открытии экрана
  useEffect(() => {
    let cancelled = false;

    const markViewed = async () => {
      try {
        await markEventViewed(item.id);
        if (!cancelled) {
          // опционально для дебага:
          // console.log("VIEW MARKED", item.id);
        }
      } catch (e: any) {
        // не показываем Alert, чтобы не мешать пользователю — это тихая метрика
        console.log('mark view error:', e?.response?.data || e?.message || e);
      }
    };

    markViewed();

    return () => {
      cancelled = true;
    };
  }, [item.id]);

  // ✅ 2) загрузка responded/favorites
  useEffect(() => {
    (async () => {
      try {
        const [resp, favs] = await Promise.all([getRespondedEvents(), getFavorites()]);
        setResponded(resp.some((e: any) => e.id === item.id));
        setFavorited(favs.some((e: any) => e.id === item.id));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, [item.id]);

  // ✅ 3) загрузка организатора
  useEffect(() => {
    (async () => {
      try {
        if (item.creator) {
          setCreator(item.creator);
          return;
        }
        if (item.creator_id) {
          const user = await getUserById(item.creator_id);
          setCreator(user);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingCreator(false);
      }
    })();
  }, [item.creator, item.creator_id]);

  // ✅ 4) справочник интересов (если пришли только interest_ids)
  useEffect(() => {
    const hasIds = Array.isArray(item.interest_ids) && item.interest_ids.length > 0;
    const hasObjects = Array.isArray(item.interests) && item.interests.length > 0;

    if (!hasIds || hasObjects) return;

    (async () => {
      try {
        setLoadingInterests(true);
        const all = await getInterests();
        setAllInterests(all || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoadingInterests(false);
      }
    })();
  }, [item.interest_ids, item.interests]);

  const eventImageUri = useMemo(() => {
    if (!item.img_link) return 'https://via.placeholder.com/400x250';
    return item.img_link.startsWith('http') ? item.img_link : joinApiUrl(item.img_link);
  }, [item.img_link]);

  const creatorAvatarUri = useMemo(() => {
    if (!creator?.avatar_link) return 'https://via.placeholder.com/50';
    return creator.avatar_link.includes('://') ? creator.avatar_link : joinApiUrl(creator.avatar_link);
  }, [creator?.avatar_link]);

  const interestNames = useMemo(() => {
    if (Array.isArray(item.interests) && item.interests.length > 0) {
      return item.interests.map(i => i.name).filter(Boolean);
    }
    if (Array.isArray(item.interest_ids) && item.interest_ids.length > 0) {
      const map = new Map(allInterests.map(i => [i.id, i.name]));
      return item.interest_ids.map(id => map.get(id)).filter(Boolean) as string[];
    }
    return [];
  }, [item.interests, item.interest_ids, allInterests]);

  const toggleFavorite = async () => {
    try {
      if (favorited) {
        await removeFavorite(item.id);
        setFavorited(false);
      } else {
        await addFavorite(item.id);
        setFavorited(true);
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось изменить избранное.');
    }
  };

  const toggleResponse = async () => {
    try {
      if (responded) {
        await unrespondFromEvent(item.id);
        setResponded(false);
      } else {
        await respondToEvent(item.id);
        setResponded(true);
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось выполнить действие.');
    }
  };

  const handleShowOnMap = () => {
    if (!item.coordinates) {
      Alert.alert('Координаты отсутствуют', 'Невозможно показать событие на карте.');
      return;
    }
    navigation.navigate('Map', { eventCoordinates: item.coordinates, eventName: item.name });
  };

  const goToCreatorEvents = () => {
    if (!creator) return;

    const params = { creatorId: creator.id, creatorName: creator.username };

    const state = navigation.getState?.();
    const hasHere = state?.routeNames?.includes?.('CreatorEvents');

    if (hasHere) {
      navigation.navigate('CreatorEvents', params);
      return;
    }

    const parent = navigation.getParent?.();
    const pState = parent?.getState?.();
    const hasInParent = pState?.routeNames?.includes?.('CreatorEvents');

    if (parent && hasInParent) {
      parent.navigate('CreatorEvents', params);
      return;
    }

    Alert.alert('Навигация', "Экран 'CreatorEvents' не зарегистрирован в навигаторах.");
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

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007bff" />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.imageContainer}>
        <Image source={{ uri: eventImageUri }} style={styles.image} />
        <TouchableOpacity style={styles.favoriteBtn} onPress={toggleFavorite} activeOpacity={0.8}>
          <MaterialCommunityIcons
            name={favorited ? 'heart' : 'heart-outline'}
            color={favorited ? '#ff3b30' : '#fff'}
            size={28}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.headerSection}>
        <Text style={styles.title}>{item.name}</Text>
      </View>

      <View style={styles.infoSection}>
        <View style={styles.infoCard}>
          <View style={styles.infoIconContainer}>
            <Icon type={Icons.Feather} name="calendar" color="#007bff" size={20} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Дата и время</Text>
            <Text style={styles.infoText}>
              {new Date(item.date_time).toLocaleString('ru-RU', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIconContainer}>
            <Icon type={Icons.Feather} name="tag" color="#007bff" size={20} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Интересы</Text>

            {loadingInterests ? (
              <ActivityIndicator style={{ marginTop: 6 }} size="small" color="#007bff" />
            ) : interestNames.length > 0 ? (
              <View style={styles.chipsWrap}>
                {interestNames.slice(0, 10).map((n) => (
                  <View key={n} style={styles.chip}>
                    <Text style={styles.chipText}>{n}</Text>
                  </View>
                ))}
                {interestNames.length > 10 && (
                  <View style={styles.chipMuted}>
                    <Text style={styles.chipText}>+{interestNames.length - 10}</Text>
                  </View>
                )}
              </View>
            ) : (
              <Text style={styles.infoTextMuted}>Интересы не указаны</Text>
            )}
          </View>
        </View>

        {item.address && (
          <View style={styles.infoCard}>
            <View style={styles.infoIconContainer}>
              <Icon type={Icons.Feather} name="map-pin" color="#007bff" size={20} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Место проведения</Text>
              <Text style={styles.infoText}>{item.address}</Text>
            </View>
          </View>
        )}

        {item.max_participants && (
          <View style={styles.infoCard}>
            <View style={styles.infoIconContainer}>
              <Icon type={Icons.Feather} name="users" color="#007bff" size={20} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Максимум участников</Text>
              <Text style={styles.infoText}>{item.max_participants}</Text>
            </View>
          </View>
        )}
      </View>

      {item.description && (
        <View style={styles.descriptionSection}>
          <Text style={styles.sectionTitle}>О событии</Text>
          <View style={styles.descriptionCard}>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        </View>
      )}

      {loadingCreator ? (
        <View style={styles.creatorSection}>
          <Text style={styles.sectionTitle}>Организатор</Text>
          <ActivityIndicator size="small" color="#007bff" style={{ marginTop: 12 }} />
        </View>
      ) : creator ? (
        <View style={styles.creatorSection}>
          <Text style={styles.sectionTitle}>Организатор</Text>

          <TouchableOpacity activeOpacity={0.7} onPress={goToCreatorEvents} style={styles.creatorCard}>
            <Image source={{ uri: creatorAvatarUri }} style={styles.creatorAvatar} />

            <View style={styles.creatorInfo}>
              <Text style={styles.creatorName}>{creator.username}</Text>
              {creator.rating !== undefined ? (
                <View style={styles.creatorRating}>
                  <Text style={styles.creatorStars}>{renderStars(creator.rating)}</Text>
                  <Text style={styles.creatorRatingText}>{creator.rating.toFixed(1)}</Text>
                </View>
              ) : (
                <Text style={styles.creatorRatingSubtext}>Рейтинг не установлен</Text>
              )}
            </View>

            <Icon type={Icons.Feather} name="chevron-right" color="#c7c7cc" size={24} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View style={styles.actionsSection}>
        <TouchableOpacity style={styles.mapButton} onPress={handleShowOnMap} activeOpacity={0.7}>
          <Icon type={Icons.Feather} name="map" color="#007bff" size={20} />
          <Text style={styles.mapButtonText}>Показать на карте</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.respondButton, responded && styles.respondButtonActive]}
          onPress={toggleResponse}
          activeOpacity={0.7}
        >
          <Text style={styles.respondButtonText}>{responded ? 'Отменить отклик' : 'Откликнуться'}</Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#efeff4' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#efeff4' },

  imageContainer: { position: 'relative' },
  image: { width: '100%', height: 300, backgroundColor: '#e5e5ea' },
  favoriteBtn: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerSection: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#d1d1d6',
  },
  title: { fontSize: 28, fontWeight: '700', color: '#000', lineHeight: 34 },

  infoSection: { marginTop: 20 },
  infoCard: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderBottomWidth: 0.5,
    borderBottomColor: '#d1d1d6',
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f2f2f7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 13, color: '#8e8e93', marginBottom: 6 },
  infoText: { fontSize: 16, color: '#000', lineHeight: 22 },
  infoTextMuted: { fontSize: 15, color: '#8e8e93', lineHeight: 22 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: '#f2f2f7', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipMuted: { backgroundColor: '#e5e5ea', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipText: { color: '#000', fontSize: 13, fontWeight: '600' },

  descriptionSection: { marginTop: 20, paddingHorizontal: 16 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#000', marginBottom: 12 },
  descriptionCard: {
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  description: { fontSize: 16, color: '#000', lineHeight: 24 },

  creatorSection: { marginTop: 20, paddingHorizontal: 16 },
  creatorCard: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  creatorAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#e5e5ea', marginRight: 12 },
  creatorInfo: { flex: 1 },
  creatorName: { fontSize: 17, fontWeight: '600', color: '#000', marginBottom: 4 },
  creatorRating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  creatorStars: { fontSize: 14 },
  creatorRatingText: { fontSize: 15, color: '#8e8e93', fontWeight: '500' },
  creatorRatingSubtext: { fontSize: 14, color: '#8e8e93' },

  actionsSection: { marginTop: 20, paddingHorizontal: 16, gap: 12 },
  mapButton: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#007bff',
    gap: 8,
  },
  mapButtonText: { fontSize: 17, fontWeight: '600', color: '#007bff' },
  respondButton: {
    backgroundColor: '#34c759',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  respondButtonActive: { backgroundColor: '#ff3b30' },
  respondButtonText: { fontSize: 17, fontWeight: '600', color: '#fff' },
});
