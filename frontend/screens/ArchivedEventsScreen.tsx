import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import Icon, { Icons } from '../components/Icons';
import AppDialog from '../components/AppDialog';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { API_URL, getMyArchivedEvents, unarchiveMyEvent } from '../api/api';
import RestoreEventButton from '../components/RestoreEventButton';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { useTabBarLayout } from '../constants/layout';

type EventItem = {
  id: number;
  name: string;
  description?: string;
  date_time: string;
  img_link?: string;
  address?: string;
  creator_id: number;
};

const imageUrl = (img_link?: string) => {
  if (!img_link) return 'https://via.placeholder.com/300x150';
  if (img_link.startsWith('http')) return img_link;
  const base = API_URL.replace(/\/+$/, '');
  return `${base}${img_link}`;
};

export default function ArchivedEventsScreen() {
  const navigation = useNavigation<any>();
  const theme = useAppTheme();
  const { listPadAboveTabBar } = useTabBarLayout();
  const styles = useMemo(() => createStyles(theme, listPadAboveTabBar), [theme.themeId, listPadAboveTabBar]);

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const [dialog, setDialog] = useState<{
    visible: boolean;
    mode: 'confirm' | 'alert';
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm?: () => void;
  }>({ visible: false, mode: 'alert', title: '', message: '', confirmLabel: 'OK' });

  const closeDialog = () => setDialog((d) => ({ ...d, visible: false }));

  const showAlert = (title: string, message: string, onOk?: () => void) => {
    setDialog({
      visible: true,
      mode: 'alert',
      title,
      message,
      confirmLabel: 'OK',
      onConfirm: () => {
        closeDialog();
        onOk?.();
      },
    });
  };

  const load = useCallback(async () => {
    const data = await getMyArchivedEvents({ offset: 0, limit: 100 });
    setEvents(data?.events ?? []);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      (async () => {
        try {
          setLoading(true);
          await load();
        } catch {
          if (!cancelled) showAlert('Ошибка', 'Не удалось загрузить архив');
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } catch {
      showAlert('Ошибка', 'Не удалось обновить архив');
    } finally {
      setRefreshing(false);
    }
  };

  const runUnarchive = async (item: EventItem) => {
    try {
      setProcessingId(item.id);
      await unarchiveMyEvent(item.id);
      setEvents((prev) => prev.filter((e) => e.id !== item.id));
      showAlert('Готово', 'Событие снова в списке «Мои события»');
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Не удалось восстановить';
      showAlert('Ошибка', msg);
    } finally {
      setProcessingId(null);
    }
  };

  const handleUnarchive = (item: EventItem) => {
    setDialog({
      visible: true,
      mode: 'confirm',
      title: 'Восстановить',
      message: 'Вернуть событие в активные объявления?',
      confirmLabel: 'Восстановить',
      onConfirm: () => {
        closeDialog();
        void runUnarchive(item);
      },
    });
  };

  const openDetail = (item: EventItem) => {
    navigation.navigate('MyEventDetail', { item, fromArchive: true });
  };

  const renderItem = ({ item }: { item: EventItem }) => (
    <View style={styles.cardWrap}>
      <TouchableOpacity style={styles.card} onPress={() => openDetail(item)} activeOpacity={0.85}>
        <Image source={{ uri: imageUrl(item.img_link) }} style={styles.image} />
        <View style={styles.cardContent}>
          <Text style={styles.title} numberOfLines={2}>
            {item.name}
          </Text>
          {item.description ? (
            <Text style={styles.desc} numberOfLines={2}>
              {item.description}
            </Text>
          ) : null}
          {item.address ? (
            <View style={styles.locationRow}>
              <Icon type={Icons.Feather} name="map-pin" color={theme.colors.textMuted} size={12} />
              <Text style={styles.locationText} numberOfLines={1}>
                {item.address}
              </Text>
            </View>
          ) : null}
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
      <RestoreEventButton
        onPress={() => handleUnarchive(item)}
        loading={processingId === item.id}
        style={styles.restoreBtn}
      />
    </View>
  );

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <StackGlassHeader title="Архив событий" />
        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={theme.colors.accent} />
          </View>
        ) : (
          <FlatList
            key="archive-cols-2"
            data={events}
            keyExtractor={(e) => String(e.id)}
            renderItem={renderItem}
            numColumns={2}
            columnWrapperStyle={styles.row}
            contentContainerStyle={[styles.list, events.length === 0 && styles.listEmpty]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.accent} />
            }
            ListEmptyComponent={
              <View style={styles.empty}>
                <Icon type={Icons.Feather} name="archive" color={theme.colors.textMuted} size={48} />
                <Text style={styles.emptyTitle}>Архив пуст</Text>
                <Text style={styles.emptyText}>Здесь появятся события, которые вы перенесли в архив</Text>
              </View>
            }
          />
        )}
      </View>

      <AppDialog
        visible={dialog.visible}
        mode={dialog.mode}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        destructive={dialog.destructive}
        loading={processingId !== null && dialog.mode === 'confirm'}
        onConfirm={() => dialog.onConfirm?.()}
        onCancel={closeDialog}
      />
    </ScreenBackground>
  );
}

function createStyles(theme: AppTheme, listPadAboveTabBar: number) {
  const { colors } = theme;
  return StyleSheet.create({
    shell: { flex: 1, minHeight: 0 },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    list: { paddingHorizontal: 12, paddingBottom: listPadAboveTabBar + 16, paddingTop: 8 },
    listEmpty: { flexGrow: 1 },
    row: { justifyContent: 'space-between' },
    cardWrap: { width: '48%', marginBottom: 12 },
    card: {
      backgroundColor: colors.cardGlass,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: colors.borderGlass,
      overflow: 'hidden',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 14 },
      shadowOpacity: 0.1,
      shadowRadius: 24,
      elevation: 4,
    },
    image: { width: '100%', height: 120, backgroundColor: colors.imagePlaceholder },
    cardContent: { padding: 12 },
    title: { fontSize: 16, fontWeight: '600', color: colors.textPrimary, marginBottom: 6, lineHeight: 20 },
    desc: { fontSize: 13, color: colors.textSecondary, marginBottom: 8, lineHeight: 18 },
    locationRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
    locationText: { fontSize: 12, color: colors.textSecondary, marginLeft: 4, flex: 1 },
    dateRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
    dateText: { fontSize: 12, color: colors.accent, marginLeft: 4, fontWeight: '500' },
    restoreBtn: { marginTop: 8 },
    empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 24 },
    emptyTitle: { marginTop: 16, fontSize: 18, fontWeight: '700', color: colors.textPrimary },
    emptyText: { marginTop: 8, fontSize: 14, color: colors.textSecondary, textAlign: 'center' },
  });
}
