import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp, NavigationProp } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import Icon, { Icons } from '../components/Icons';

import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import {
  API_URL,
  getFavorites,
  addFavorite,
  removeFavorite,
  getRespondedEvents,
  getPendingJoinEventIds,
  withdrawJoinRequest,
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
  Map: { eventCoordinates: string; eventName: string; eventId?: number };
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
  const theme = useAppTheme();
  const styles = useMemo(() => createEventDetailStyles(theme), [theme.themeId]);

  const [responded, setResponded] = useState(false);
  /** Заявка createJoinRequest (как на карточке «Отправлено»), не путать с respondToEvent. */
  const [pendingJoin, setPendingJoin] = useState(false);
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

  const refreshParticipation = useCallback(async () => {
    try {
      const [resp, favs, pendingIds] = await Promise.all([
        getRespondedEvents(),
        getFavorites(),
        getPendingJoinEventIds(),
      ]);
      setResponded((resp || []).some((e: any) => e.id === item.id));
      setFavorited((favs || []).some((e: any) => e.id === item.id));
      setPendingJoin((pendingIds || []).includes(item.id));
    } catch (e) {
      console.error(e);
    }
  }, [item.id]);

  // ✅ 2) первая загрузка responded / избранное / заявка на участие
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await refreshParticipation();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item.id, refreshParticipation]);

  useFocusEffect(
    useCallback(() => {
      refreshParticipation();
    }, [refreshParticipation]),
  );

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

  const withdrawPendingJoinRequest = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        Alert.alert('Ошибка', 'Токен не найден. Войдите заново.');
        return;
      }
      await withdrawJoinRequest(item.id, token);
      setPendingJoin(false);
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось отозвать заявку.');
    }
  };

  const toggleResponse = async () => {
    if (pendingJoin && !responded) {
      return;
    }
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
    navigation.navigate('Map', {
      eventCoordinates: item.coordinates,
      eventName: item.name,
      eventId: item.id,
    });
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
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Детали события" />
          <View style={styles.loadingInner}>
            <ActivityIndicator size="large" color={theme.colors.accent} />
          </View>
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
    <View style={styles.pageShell}>
      <StackGlassHeader title="Детали события" />
      <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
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

      <View style={[theme.glassCard, styles.headerSection]}>
        <Text style={styles.title}>{item.name}</Text>
      </View>

      <View style={styles.infoSection}>
        <View style={[theme.glassCard, styles.infoCard]}>
          <View style={styles.infoIconContainer}>
            <Icon type={Icons.Feather} name="calendar" color={theme.colors.accent} size={20} />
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

        <View style={[theme.glassCard, styles.infoCard]}>
          <View style={styles.infoIconContainer}>
            <Icon type={Icons.Feather} name="tag" color={theme.colors.accent} size={20} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Интересы</Text>

            {loadingInterests ? (
              <ActivityIndicator style={{ marginTop: 6 }} size="small" color={theme.colors.accent} />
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
          <View style={[theme.glassCard, styles.infoCard]}>
            <View style={styles.infoIconContainer}>
              <Icon type={Icons.Feather} name="map-pin" color={theme.colors.accent} size={20} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Место проведения</Text>
              <Text style={styles.infoText}>{item.address}</Text>
            </View>
          </View>
        )}

        {item.max_participants && (
          <View style={[theme.glassCard, styles.infoCard]}>
            <View style={styles.infoIconContainer}>
              <Icon type={Icons.Feather} name="users" color={theme.colors.accent} size={20} />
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
          <View style={[theme.glassCard, styles.descriptionCard]}>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        </View>
      )}

      {loadingCreator ? (
        <View style={styles.creatorSection}>
          <Text style={styles.sectionTitle}>Организатор</Text>
          <ActivityIndicator size="small" color={theme.colors.accent} style={{ marginTop: 12 }} />
        </View>
      ) : creator ? (
        <View style={styles.creatorSection}>
          <Text style={styles.sectionTitle}>Организатор</Text>

          <TouchableOpacity activeOpacity={0.7} onPress={goToCreatorEvents} style={[theme.glassCard, styles.creatorCard]}>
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
        <TouchableOpacity style={[theme.glassCard, styles.mapButton]} onPress={handleShowOnMap} activeOpacity={0.7}>
          <Icon type={Icons.Feather} name="map" color={theme.colors.accent} size={20} />
          <Text style={styles.mapButtonText}>Показать на карте</Text>
        </TouchableOpacity>

        {pendingJoin && !responded ? (
          <TouchableOpacity
            style={[styles.respondButton, styles.respondButtonPending]}
            onPress={withdrawPendingJoinRequest}
            activeOpacity={0.7}
          >
            <Text style={styles.respondButtonTextPending}>Отправлено</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.respondButton, responded && styles.respondButtonActive]}
            onPress={toggleResponse}
            activeOpacity={0.7}
          >
            <Text style={styles.respondButtonText}>
              {responded ? 'Отменить отклик' : 'Откликнуться'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </ScrollView>
    </View>
    </ScreenBackground>
  );
}

function createEventDetailStyles({ colors, radii, shadows }: AppTheme) {
  return StyleSheet.create({
  pageShell: { flex: 1, minHeight: 0 },
  scroll: { flex: 1, minHeight: 0, backgroundColor: 'transparent' },
  scrollContent: { flexGrow: 1, paddingBottom: 180 },
  loadingInner: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  imageContainer: { position: 'relative' },
  image: { width: '100%', height: 300, backgroundColor: colors.imagePlaceholder },
  favoriteBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerSection: {
    marginHorizontal: 14,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    ...shadows.soft,
  },
  title: { fontSize: 26, fontWeight: '800', color: colors.textPrimary, lineHeight: 32 },

  infoSection: { marginTop: 14, paddingHorizontal: 14, gap: 10 },
  infoCard: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    ...shadows.soft,
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 13, color: colors.textMuted, marginBottom: 6 },
  infoText: { fontSize: 16, color: colors.textPrimary, lineHeight: 22 },
  infoTextMuted: { fontSize: 15, color: colors.textMuted, lineHeight: 22 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.35)',
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  chipMuted: {
    backgroundColor: 'rgba(203, 223, 238, 0.6)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  chipText: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },

  descriptionSection: { marginTop: 16, paddingHorizontal: 14 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.textPrimary, marginBottom: 10 },
  descriptionCard: {
    padding: 16,
    ...shadows.soft,
  },
  description: { fontSize: 16, color: colors.textPrimary, lineHeight: 24 },

  creatorSection: { marginTop: 16, paddingHorizontal: 14 },
  creatorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    ...shadows.soft,
  },
  creatorAvatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.imagePlaceholder, marginRight: 12 },
  creatorInfo: { flex: 1 },
  creatorName: { fontSize: 17, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  creatorRating: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  creatorStars: { fontSize: 14 },
  creatorRatingText: { fontSize: 15, color: colors.textMuted, fontWeight: '500' },
  creatorRatingSubtext: { fontSize: 14, color: colors.textMuted },

  actionsSection: { marginTop: 18, paddingHorizontal: 14, gap: 12 },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: colors.accent,
    gap: 8,
    ...shadows.soft,
  },
  mapButtonText: { fontSize: 17, fontWeight: '700', color: colors.accentDeep },
  respondButton: {
    backgroundColor: colors.success,
    paddingVertical: 16,
    borderRadius: radii.buttonLarge,
    alignItems: 'center',
    ...shadows.soft,
  },
  respondButtonActive: { backgroundColor: colors.danger },
  respondButtonPending: {
    backgroundColor: 'rgba(203, 223, 238, 0.95)',
    opacity: 1,
  },
  respondButtonText: { fontSize: 17, fontWeight: '700', color: colors.textOnAccent },
  respondButtonTextPending: { fontSize: 17, fontWeight: '700', color: colors.textSecondary },
});
}
