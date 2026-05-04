import React, { useEffect, useMemo, useState } from 'react';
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
import ScreenBackground from '../components/ScreenBackground';

import { getFavorites, removeFavorite, API_URL } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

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
  const theme = useAppTheme();
  const styles = useMemo(() => createFavoritesStyles(theme), [theme]);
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
      <ScreenBackground>
        <View style={styles.loaderContainer}>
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
        <Text style={styles.headerTitle}>Избранное</Text>
        {items.length > 0 && (
          <Text style={styles.headerCount}>
            {items.length} {items.length === 1 ? 'событие' : items.length < 5 ? 'события' : 'событий'}
          </Text>
        )}
      </View>

      <FlatList
        style={styles.listFlex}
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
              <Icon type={Icons.Feather} name="heart" color={theme.colors.accent} size={52} />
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
    </ScreenBackground>
  );
}

function createFavoritesStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
  shell: {
    flex: 1,
    minHeight: 0,
    overflow: 'hidden',
  },

  // Loader
  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    marginBottom: 2,
  },
  headerCount: {
    fontSize: 13,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '600',
  },

  listFlex: {
    flex: 1,
  },

  // Список
  list: {
    paddingHorizontal: 12,
    paddingBottom: 120,
    paddingTop: 6,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  // Карточка события
  card: {
    backgroundColor: colors.cardGlass,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderGlass,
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
    backgroundColor: colors.imagePlaceholder,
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
    color: colors.textPrimary,
    lineHeight: 20,
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 13,
    color: colors.accentDeep,
    fontWeight: '500',
  },

  // Кнопка удаления
  removeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.cardGlassMid,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderGlass,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  removeIcon: {
    fontSize: 24,
    color: colors.danger,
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
    backgroundColor: colors.cardGlassStrong,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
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
    lineHeight: 22,
  },
});
}