import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
  RefreshControl,
} from 'react-native';
import { useNavigation, NavigationProp, useFocusEffect } from '@react-navigation/native';

import Icon, { Icons } from '../components/Icons';
import ScreenBackground from '../components/ScreenBackground';
import { API_URL, getEvents, getProfile } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { useTabBarLayout } from '../constants/layout';

type EventItem = {
  id: number;
  name: string;
  description?: string;
  date_time: string;
  img_link?: string;
  address?: string;
  max_participants?: number;
  creator_id: number;
};

type Me = {
  id: number;
  username: string;
  email: string;
};

const normalizeApiUrl = (url: string) => url.replace(/\/+$/, '');

const imageUrl = (img_link?: string) => {
  if (!img_link) return 'https://via.placeholder.com/300x150';
  if (img_link.startsWith('http')) return img_link;
  return `${normalizeApiUrl(API_URL)}${img_link}`;
};

export default function AnnouncementsScreen() {
  const navigation = useNavigation<NavigationProp<any>>();
  const theme = useAppTheme();
  const { fabBottom } = useTabBarLayout();
  const styles = useMemo(() => createAnnouncementsStyles(theme, fabBottom), [theme, fabBottom]);

  const [me, setMe] = useState<Me | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 400);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const loadMe = useCallback(async () => {
    const profile = await getProfile();
    setMe(profile);
    return profile as Me;
  }, []);

  const loadAllEvents = useCallback(async () => {
    const collected: EventItem[] = [];
    let offset = 0;

    const limitsToTry = [100, 50, 20];
    let limitIdx = 0;
    let limit = limitsToTry[limitIdx];

    let total = Infinity;

    while (offset < total) {
      try {
        const data = await getEvents({
          search: debouncedSearchQuery,
          date_filter: 'all',
          offset,
          limit,
        });

        const page: EventItem[] = data?.events ?? [];
        total = typeof data?.total === 'number' ? data.total : offset + page.length;

        collected.push(...page);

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
  }, [debouncedSearchQuery]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const profile = await loadMe();
      await loadAllEvents();

      if (!profile?.id) {
        Alert.alert('Ошибка', 'Не удалось определить текущего пользователя');
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось загрузить данные');
    } finally {
      setLoading(false);
    }
  }, [loadMe, loadAllEvents]);

  const isFirstFocus = React.useRef(true);

  useEffect(() => {
    load();
  }, [load]);

  // Обновить список при возврате (например, после архива), без бесконечного цикла load()
  useFocusEffect(
    useCallback(() => {
      if (isFirstFocus.current) {
        isFirstFocus.current = false;
        return;
      }
      void load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const myEvents = useMemo(() => {
    if (!me) return [];
    return events.filter((e) => e.creator_id === me.id);
  }, [events, me]);

  const openEventDetail = (item: EventItem) => {
    navigation.navigate('MyEventDetail', { item });
  };

  const renderItem = ({ item }: { item: EventItem }) => {
    const uri = imageUrl(item.img_link);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openEventDetail(item)}
        activeOpacity={0.7}
      >
        <Image source={{ uri }} style={styles.image} />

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
              <Icon type={Icons.Feather} name="map-pin" color={theme.colors.textMuted} size={12} />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          )}

          <View style={styles.dateRow}>
            <Icon type={Icons.Feather} name="calendar" color={theme.colors.accent} size={12} />
            <Text style={styles.dateText}>
              {new Date(item.date_time).toLocaleString('ru-RU', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const onCreatePress = () => {
    navigation.navigate('CreateEvent');
  };

  if (loading) {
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
        <Text style={styles.headerTitle}>Мои события</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.archiveHeaderBtn}
            onPress={() => navigation.navigate('ArchivedEvents')}
            activeOpacity={0.85}
            accessibilityLabel="Архив событий"
          >
            <Icon type={Icons.Feather} name="archive" color={theme.colors.accentDeep} size={22} />
          </TouchableOpacity>
          {me ? <Text style={styles.headerSubtitle}>@{me.username}</Text> : null}
        </View>
      </View>

      {/* Поиск */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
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
      </View>


      {/* Список событий */}
      <FlatList
        key="cols-2"
        style={styles.listFlex}
        data={myEvents}
        renderItem={renderItem}
        keyExtractor={(e) => e.id.toString()}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[
          styles.list,
          myEvents.length === 0 && styles.listEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh}
            tintColor={theme.colors.accent}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="calendar" color={theme.colors.accent} size={52} />
            </View>
            <Text style={styles.emptyTitle}>Нет событий</Text>
            <Text style={styles.emptyText}>
              У вас пока нет созданных событий.{'\n'}
              Нажмите кнопку ниже, чтобы создать первое!
            </Text>
          </View>
        }
      />

      <TouchableOpacity style={styles.createButton} onPress={onCreatePress} activeOpacity={0.85}>
        <Icon type={Icons.Feather} name="plus" color={theme.colors.accentDeep} size={24} />
        <Text style={styles.createButtonText}>Создать событие</Text>
      </TouchableOpacity>
      </View>
    </ScreenBackground>
  );
}

function createAnnouncementsStyles(theme: AppTheme, fabBottom: number) {
  const { colors } = theme;
  const listBottomPad = fabBottom + 56;
  return StyleSheet.create({
  shell: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },

  // Шапка
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  archiveHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cardGlass,
    borderWidth: 1,
    borderColor: colors.borderGlass,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },

  // Поиск
  searchContainer: {
    marginTop: 4,
    marginBottom: 16,
    marginHorizontal: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: colors.cardGlassSearch,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.cardGlassMid,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 36,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
    marginLeft: 8,
  },


  listFlex: {
    flex: 1,
  },

  // Список (нижний отступ: плавающая кнопка «Создать» + таб-бар)
  list: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: listBottomPad,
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
  cardContent: {
    padding: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
    lineHeight: 20,
  },
  desc: {
    fontSize: 13,
    color: colors.textSecondary,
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
    color: colors.textSecondary,
    marginLeft: 4,
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  dateText: {
    fontSize: 12,
    color: colors.accent,
    marginLeft: 4,
    fontWeight: '500',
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
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },

  createButton: {
    position: 'absolute',
    bottom: fabBottom,
    left: 16,
    right: 16,
    backgroundColor: colors.cardGlassMid,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    paddingVertical: 16,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 12,
    zIndex: 110,
  },
  createButtonText: {
    color: colors.accentDeep,
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 8,
  },
});
}