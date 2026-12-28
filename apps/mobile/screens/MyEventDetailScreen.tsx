import React, { useMemo as useReactMemo } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { API_URL, archiveMyEvent, unarchiveMyEvent } from '../api/api';
import type { RootStackParamList } from '../App';
import AppDialog from '../components/AppDialog';
import RestoreEventButton from '../components/RestoreEventButton';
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
};

const joinApiUrl = (path: string) => {
  const base = API_URL.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${base}${p}`;
};

export default function MyEventDetailScreen() {
  const route = useRoute<RouteT>();
  const navigation = useNavigation<any>();
  const item = route.params?.item as EventItem | undefined;
  const fromArchive = !!(route.params as { fromArchive?: boolean })?.fromArchive;
  const theme = useAppTheme();
  const styles = useReactMemo(() => createMyEventStyles(theme), [theme.themeId]);

  const eventImageUri = useReactMemo(() => {
    if (!item?.img_link) return 'https://via.placeholder.com/400x250';
    return item.img_link.startsWith('http') ? item.img_link : joinApiUrl(item.img_link);
  }, [item?.img_link]);

  const dateStr = useReactMemo(() => {
    if (!item?.date_time) return '';
    return new Date(item.date_time).toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }, [item?.date_time]);

  const [archiving, setArchiving] = React.useState(false);
  const [dialog, setDialog] = React.useState<{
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

  if (!item?.id) {
    return (
      <ScreenBackground>
        <View style={styles.pageShell}>
          <StackGlassHeader title="Моё событие" />
          <View style={[styles.fill, styles.centered]}>
            <Text style={styles.errorText}>Событие не найдено</Text>
            <TouchableOpacity style={[styles.actionButton, styles.mapButton]} onPress={() => navigation.goBack()}>
              <Text style={styles.actionButtonText}>Назад</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScreenBackground>
    );
  }

  const onEdit = () => {
    navigation.navigate('EditEvent', { item });
  };

  const runArchive = async () => {
    try {
      setArchiving(true);
      await archiveMyEvent(item.id);
      showAlert('Готово', 'Событие перенесено в архив', () => navigation.navigate('Announcements'));
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Не удалось архивировать';
      showAlert('Ошибка', msg);
    } finally {
      setArchiving(false);
    }
  };

  const runUnarchive = async () => {
    try {
      setArchiving(true);
      await unarchiveMyEvent(item.id);
      showAlert('Готово', 'Событие восстановлено', () => navigation.navigate('Announcements'));
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      const msg = typeof detail === 'string' ? detail : 'Не удалось восстановить';
      showAlert('Ошибка', msg);
    } finally {
      setArchiving(false);
    }
  };

  const onArchive = () => {
    if (fromArchive) {
      setDialog({
        visible: true,
        mode: 'confirm',
        title: 'Восстановить',
        message: 'Вернуть событие в активные объявления?',
        confirmLabel: 'Восстановить',
        onConfirm: () => {
          closeDialog();
          void runUnarchive();
        },
      });
      return;
    }
    setDialog({
      visible: true,
      mode: 'confirm',
      title: 'В архив',
      message: 'Событие скроется из общей ленты. Перенести в архив?',
      confirmLabel: 'В архив',
      destructive: true,
      onConfirm: () => {
        closeDialog();
        void runArchive();
      },
    });
  };

  const onShowOnMap = () => {
    if (!item.coordinates) {
      showAlert('Координаты отсутствуют', 'Невозможно показать это событие на карте.');
      return;
    }
    navigation.navigate('Map', {
      eventCoordinates: item.coordinates,
      eventName: item.name,
      eventId: item.id,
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
          <Text style={styles.title}>{item.name}</Text>
        </View>

        <View style={[theme.glassCard, styles.infoBlock]}>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons name="calendar" size={16} color={theme.colors.textMuted} />
            <Text style={styles.infoText}>{dateStr}</Text>
          </View>

          {item.address ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="map-marker-outline" size={16} color={theme.colors.textMuted} />
              <Text style={[styles.infoText, { flex: 1 }]}>{item.address}</Text>
            </View>
          ) : null}

          {item.max_participants ? (
            <View style={styles.infoRow}>
              <MaterialCommunityIcons name="account-group-outline" size={16} color={theme.colors.textMuted} />
              <Text style={styles.infoText}>Максимум участников: {item.max_participants}</Text>
            </View>
          ) : null}
        </View>

        {item.description ? (
          <View style={[theme.glassCard, styles.descriptionContainer]}>
            <Text style={styles.descriptionTitle}>Описание</Text>
            <Text style={styles.description}>{item.description}</Text>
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

            {fromArchive ? (
              <RestoreEventButton
                onPress={onArchive}
                loading={archiving}
                style={styles.halfButton}
              />
            ) : (
              <TouchableOpacity
                style={[styles.actionButton, styles.archiveButton, archiving && { opacity: 0.6 }]}
                onPress={onArchive}
                disabled={archiving}
                activeOpacity={0.85}
              >
                {archiving ? (
                  <ActivityIndicator color={theme.colors.textOnAccent} size="small" />
                ) : (
                  <Text style={styles.actionButtonText}>В архив</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
      </View>

      <AppDialog
        visible={dialog.visible}
        mode={dialog.mode}
        title={dialog.title}
        message={dialog.message}
        confirmLabel={dialog.confirmLabel}
        destructive={dialog.destructive}
        loading={archiving && dialog.mode === 'confirm'}
        onConfirm={() => dialog.onConfirm?.()}
        onCancel={closeDialog}
      />
    </ScreenBackground>
  );
}

function createMyEventStyles({ colors, radii, shadows }: AppTheme) {
  return StyleSheet.create({
  pageShell: { flex: 1, minHeight: 0 },
  fill: { flex: 1, minHeight: 0 },
  centered: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorText: { color: colors.textSecondary, textAlign: 'center', marginBottom: 16 },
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

  actionButton: {
    minHeight: 48,
    paddingVertical: 14,
    borderRadius: radii.buttonLarge,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  halfButton: { flex: 1 },
  actionButtonText: { color: colors.textOnAccent, fontSize: 16, fontWeight: '700' },

  mapButton: { backgroundColor: colors.accentDeep, ...shadows.soft },

  rowButtons: { flexDirection: 'row', gap: 12 },

  editButton: { backgroundColor: '#5a86a3' },
  archiveButton: { backgroundColor: colors.danger },
});
}
