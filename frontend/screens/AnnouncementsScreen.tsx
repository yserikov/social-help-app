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
import { useNavigation, NavigationProp } from '@react-navigation/native';

import Icon, { Icons } from '../components/Icons';
import { API_URL, getEvents, getProfile } from '../api/api';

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

  useEffect(() => {
    load();
  }, [load]);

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

      {/* Шапка */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Мои события</Text>
        <View style={styles.headerActions}>
          {me && <Text style={styles.headerSubtitle}>@{me.username}</Text>}
        </View>
      </View>

      {/* Поиск */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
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
      </View>


      {/* Список событий */}
      <FlatList
        key="cols-2"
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
            tintColor="#007bff"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="calendar" color="#6ea7cf" size={52} />
            </View>
            <Text style={styles.emptyTitle}>Нет событий</Text>
            <Text style={styles.emptyText}>
              У вас пока нет созданных событий.{'\n'}
              Нажмите кнопку ниже, чтобы создать первое!
            </Text>
          </View>
        }
      />

      {/* Кнопка создания */}
      <TouchableOpacity 
        style={styles.createButton} 
        onPress={onCreatePress} 
        activeOpacity={0.85}
      >
        <Icon type={Icons.Feather} name="plus" color="#168bd6" size={24} />
        <Text style={styles.createButtonText}>Создать событие</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#eaf3ff',
    overflow: 'hidden',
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
  headerSubtitle: {
    fontSize: 13,
    color: '#4f7c98',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },

  // Поиск
  searchContainer: {
    marginTop: 10,
    marginHorizontal: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 2,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 36,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#0b3a5b',
    marginLeft: 8,
  },


  // Список
  list: {
    paddingHorizontal: 12,
    paddingBottom: 170,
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
  cardContent: {
    padding: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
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
    color: '#4f7c98',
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
    color: '#007bff',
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
    color: '#8e8e93',
    textAlign: 'center',
    lineHeight: 22,
  },

  // Кнопка создания
  createButton: {
    position: 'absolute',
    bottom: 104,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 3,
  },
  createButtonText: {
    color: '#168bd6',
    fontSize: 17,
    fontWeight: '700',
    marginLeft: 8,
  },
});