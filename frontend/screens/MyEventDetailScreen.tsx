import React, { useMemo as useReactMemo, useState } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useFocusEffect } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

import { API_URL, archiveMyEvent, getEventById, unarchiveMyEvent } from '../api/api';
import type { RootStackParamList } from '../App';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type RouteT = RouteProp<RootStackParamList, 'MyEventDetail'>;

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
  is_archived?: boolean;
};

const joinApiUrl = (path: string) => {
  const base = API_URL.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
};

export default function MyEventDetailScreen() {
  const route = useRoute<RouteT>();
  const navigation = useNavigation<any>();
  const item = route.params.item as EventItem;
  const [currentItem, setCurrentItem] = useState<EventItem>(item);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const theme = useAppTheme();
  const styles = useReactMemo(() => createMyEventStyles(theme), [theme.themeId]);

  useFocusEffect(
    React.useCallback(() => {
      let active = true;
      (async () => {
        try {
          const fresh = await getEventById(item.id);
          if (active) {
            setCurrentItem((prev) => ({ ...fresh, is_archived: prev.is_archived }));
          }
        } catch {
          // keep local item when refresh fails
        }
      })();
      return () => {
        active = false;
      };
    }, [item.id]),
  );

  const eventImageUri = useReactMemo(() => {
    if (!currentItem.img_link) return 'https://via.placeholder.com/400x250';
    return currentItem.img_link.startsWith('http') ? currentItem.img_link : joinApiUrl(currentItem.img_link);
  }, [currentItem.img_link]);

  const dateStr = useReactMemo(() => {
    return new Date(item.date_time).toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [currentItem.date_time]);

  const onEdit = () => {
    navigation.navigate('EditEvent', { item: currentItem });
  };

  const onArchive = () => {
    (async () => {
      try {
        setArchiveBusy(true);
        if (currentItem.is_archived) {
          await unarchiveMyEvent(currentItem.id);
        } else {
          await archiveMyEvent(currentItem.id);
        }
        navigation.goBack();
      } catch (e: any) {
        Alert.alert('Ошибка', e?.response?.data?.detail || 'Не удалось изменить архивный статус');
      } finally {
        setArchiveBusy(false);
      }
    })();
  };

  const onShowOnMap = () => {
    if (!currentItem.coordinates) {
      Alert.alert('Координаты отсутствуют', 'Невозможно показать это событие на карте.');
      return;
    }
    navigation.navigate('Map', {
      eventCoordinates: currentItem.coordinates,
      eventName: currentItem.name,
      eventId: currentItem.id,
    });
  };

  return (
    <ScreenBackground>
      <View style={styles.pageShell}>
        <StackGlassHeader title="Моё событие" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Image source={{ uri: eventImageUri }} style={styles.image} />

        <View style={[theme.glassCard, styles.header]}>
          <Text style={styles.title}>{currentItem.name}</Text>
        </View>

        <View style={[theme.glassCard, styles.infoBlock]}>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="calendar" size={16} color={theme.colors.textMuted} />
            <Text style={styles.infoText}>{dateStr}</Text>
          </View>

          {currentItem.address ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="map-marker-outline" size={16} color={theme.colors.textMuted} />
              <Text style={[styles.infoText, { flex: 1 }]}>{currentItem.address}</Text>
            </View>
          ) : null}

          {currentItem.max_participants ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="account-group-outline" size={16} color={theme.colors.textMuted} />
              <Text style={styles.infoText}>Максимум участников: {currentItem.max_participants}</Text>
            </View>
          ) : null}
        </View>

        {currentItem.description ? (
          <View style={[theme.glassCard, styles.descriptionContainer]}>
            <Text style={styles.descriptionTitle}>Описание</Text>
            <Text style={styles.description}>{currentItem.description}</Text>
          </View>
        ) : null}

        <View style={styles.buttonsContainer}>
          <TouchableOpacity style={[styles.actionButton, styles.mapButton]} onPress={onShowOnMap} activeOpacity={0.85}>
            <Text style={styles.actionButtonText}>Показать на карте</Text>
          </TouchableOpacity>

          <View style={styles.rowButtons}>
            <TouchableOpacity style={[styles.actionButton, styles.editButton]} onPress={onEdit} activeOpacity={0.85}>
              <Text style={styles.actionButtonText}>Редактировать</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, styles.archiveButton, archiveBusy && { opacity: 0.65 }]}
              onPress={onArchive}
              activeOpacity={0.85}
              disabled={archiveBusy}
            >
              <Text style={styles.actionButtonText}>{currentItem.is_archived ? 'Из архива' : 'В архив'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      </View>
    </ScreenBackground>
  );
}

function createMyEventStyles({ colors, radii, shadows }: AppTheme) {
  return StyleSheet.create({
  pageShell: { flex: 1, minHeight: 0 },
  scroll: { flex: 1, minHeight: 0, backgroundColor: 'transparent' },
  content: { flexGrow: 1, paddingBottom: 180 },

  image: { width: '100%', height: 250, backgroundColor: colors.imagePlaceholder },

  header: {
    marginHorizontal: 14,
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    ...shadows.soft,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.textPrimary },

  infoBlock: {
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    ...shadows.soft,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 10,
  },
  infoText: { color: colors.textPrimary, fontSize: 15 },

  descriptionContainer: {
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    ...shadows.soft,
  },
  descriptionTitle: { fontSize: 16, fontWeight: '800', color: colors.textPrimary, marginBottom: 8 },
  description: { fontSize: 15, color: colors.textSecondary, lineHeight: 22 },

  buttonsContainer: { paddingHorizontal: 14, marginTop: 14, gap: 12 },

  actionButton: { paddingVertical: 14, borderRadius: radii.buttonLarge, alignItems: 'center', flex: 1 },
  actionButtonText: { color: colors.textOnAccent, fontSize: 16, fontWeight: '700' },

  mapButton: { backgroundColor: colors.accentDeep, ...shadows.soft },

  rowButtons: { flexDirection: 'row', gap: 12 },

  editButton: { backgroundColor: '#5a86a3' },
  archiveButton: { backgroundColor: colors.danger },
});
}
