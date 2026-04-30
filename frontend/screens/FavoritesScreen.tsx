import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Image,
  TouchableOpacity,
  Alert,
  GestureResponderEvent,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import Icon, { Icons } from '../components/Icons';

import { getFavorites, removeFavorite, API_URL } from '../api/api';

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
}

type RootStackParamList = {
  EventDetail: { item: EventItem };
};

type NavigationProp = StackNavigationProp<RootStackParamList, 'EventDetail'>;

const buildImageUrl = (img?: string) => {
  if (!img) return 'https://via.placeholder.com/160';
  if (img.startsWith('http')) return img;

  const base = API_URL.replace(/\/+$/, '');
  const path = img.startsWith('/') ? img : `/${img}`;
  return `${base}${path}`;
};

export default function FavoritesScreen() {
  const navigation = useNavigation<NavigationProp>();

  const [items, setItems] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      const data = await getFavorites();
      const arr = Array.isArray(data) ? data : (data?.favorites ?? data?.events ?? []);
      setItems(arr);
    } catch (err) {
      console.error('Ошибка загрузки избранного:', err);
      Alert.alert('Ошибка', 'Не удалось загрузить избранное');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFavorites();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchFavorites();
    } finally {
      setRefreshing(false);
    }
  };

  const onRemove = async (id: number, name: string) => {
    Alert.alert(
      'Удалить из избранного?',
      `Убрать "${name}" из избранного?`,
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Удалить',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeFavorite(id);
              setItems(prev => prev.filter(e => e.id !== id));
            } catch {
              Alert.alert('Ошибка', 'Не удалось убрать из избранного');
            }
          },
        },
      ]
    );
  };

  const openDetail = (item: EventItem) => {
    navigation.navigate('EventDetail', { item });
  };

  const renderFav = ({ item }: { item: EventItem }) => {
    const uri = buildImageUrl(item.img_link);

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.7}
        onPress={() => openDetail(item)}
      >
        <Image source={{ uri }} style={styles.image} />

        <View style={styles.content}>
          <Text style={styles.title} numberOfLines={2}>
            {item.name}
          </Text>
          
          {item.description && (
            <Text style={styles.description} numberOfLines={1}>
              {item.description}
            </Text>
          )}

          <View style={styles.metaRow}>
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
          style={styles.removeBtn}
          activeOpacity={0.7}
          onPress={(e: GestureResponderEvent) => {
            e.stopPropagation();
            onRemove(item.id, item.name);
          }}
        >
          <Text style={styles.removeIcon}>♥</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.loaderContainer}>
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
        <Text style={styles.headerTitle}>Избранное</Text>
        {items.length > 0 && (
          <Text style={styles.headerCount}>
            {items.length} {items.length === 1 ? 'событие' : items.length < 5 ? 'события' : 'событий'}
          </Text>
        )}
      </View>

      <FlatList
        data={items}
        keyExtractor={(e) => e.id.toString()}
        renderItem={renderFav}
        contentContainerStyle={[
          styles.list,
          items.length === 0 && styles.listEmpty,
        ]}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={onRefresh}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="heart" color="#6ea7cf" size={52} />
            </View>
            <Text style={styles.emptyTitle}>Избранное пусто</Text>
            <Text style={styles.emptyText}>
              Добавляйте интересные события в избранное,{'\n'}
              чтобы не потерять их
            </Text>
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

  // Loader
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#eaf3ff',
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
    marginBottom: 2,
  },
  headerCount: {
    fontSize: 13,
    color: '#4f7c98',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },

  // Список
  list: {
    paddingHorizontal: 12,
    paddingBottom: 20,
    paddingTop: 6,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  // Карточка события
  card: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  image: {
    width: 90,
    height: 90,
    borderRadius: 12,
    backgroundColor: '#e5e5ea',
    marginRight: 12,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0b3a5b',
    lineHeight: 20,
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    color: '#4f7c98',
    lineHeight: 18,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 13,
    color: '#168bd6',
    fontWeight: '500',
  },

  // Кнопка удаления
  removeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  removeIcon: {
    fontSize: 24,
    color: '#ff3b30',
  },

  // Empty state
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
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
    lineHeight: 22,
  },
});