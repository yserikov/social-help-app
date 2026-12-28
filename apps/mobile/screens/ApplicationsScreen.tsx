import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, ActivityIndicator, Alert } from 'react-native';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { acceptJoinRequest, declineJoinRequest, getEventById, getMyJoinRequests, withdrawJoinRequestById } from '../api/api';

type Tab = 'incoming' | 'outgoing';
type RootStackParamList = {
  EventDetail: { item: any };
};
type NavProp = StackNavigationProp<RootStackParamList>;
type JoinRequestItem = {
  id: number;
  event_id: number;
  event_name: string;
  requester_id: number;
  requester_username?: string | null;
  creator_id: number;
  creator_username?: string | null;
  status: string;
  created_at: string;
};

export default function ApplicationsScreen() {
  const navigation = useNavigation<NavProp>();
  const [tab, setTab] = useState<Tab>('incoming');
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);
  const [incomingData, setIncomingData] = useState<JoinRequestItem[]>([]);
  const [outgoingData, setOutgoingData] = useState<JoinRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [incoming, outgoing] = await Promise.all([
        getMyJoinRequests('incoming'),
        getMyJoinRequests('outgoing'),
      ]);
      setIncomingData(incoming);
      setOutgoingData(outgoing);
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось загрузить заявки');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const data = tab === 'incoming' ? incomingData : outgoingData;

  const handleAccept = async (id: number) => {
    try {
      setProcessingId(id);
      await acceptJoinRequest(id);
      await loadData();
    } catch {
      Alert.alert('Ошибка', 'Не удалось принять заявку');
    } finally {
      setProcessingId(null);
    }
  };

  const handleDecline = async (id: number) => {
    try {
      setProcessingId(id);
      await declineJoinRequest(id);
      await loadData();
    } catch {
      Alert.alert('Ошибка', 'Не удалось отклонить заявку');
    } finally {
      setProcessingId(null);
    }
  };

  const handleWithdraw = async (id: number) => {
    try {
      setProcessingId(id);
      await withdrawJoinRequestById(id);
      await loadData();
    } catch {
      Alert.alert('Ошибка', 'Не удалось отозвать заявку');
    } finally {
      setProcessingId(null);
    }
  };

  const statusLabel = (status: string) => {
    if (status === 'pending') return 'В ожидании';
    if (status === 'accepted') return 'Принята';
    if (status === 'declined') return 'Отклонена';
    if (status === 'withdrawn') return 'Отозвана';
    return status;
  };

  const openEventDetails = async (eventId: number) => {
    try {
      const event = await getEventById(eventId);
      navigation.navigate('EventDetail', { item: event });
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось открыть детали события');
    }
  };

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <StackGlassHeader title="Заявки" />

        <View style={[theme.glassCard, styles.tabs]}>
          <TouchableOpacity
            style={[styles.tab, tab === 'incoming' && styles.tabActive]}
            onPress={() => setTab('incoming')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'incoming' && styles.tabTextActive]}>Входящие</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, tab === 'outgoing' && styles.tabActive]}
            onPress={() => setTab('outgoing')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, tab === 'outgoing' && styles.tabTextActive]}>Исходящие</Text>
          </TouchableOpacity>
        </View>

        <FlatList
          style={styles.listFlex}
          data={data}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[theme.glassCard, styles.item]}
              activeOpacity={0.85}
              onPress={() => openEventDetails(item.event_id)}
            >
              <Text style={styles.itemTitle} numberOfLines={2}>{item.event_name}</Text>
              <Text style={styles.itemMeta}>
                {tab === 'incoming'
                  ? `От: ${item.requester_username || `#${item.requester_id}`}`
                  : `Кому: ${item.creator_username || `#${item.creator_id}`}`}
              </Text>
              <Text style={styles.itemMeta}>{new Date(item.created_at).toLocaleString('ru-RU')}</Text>
              <Text style={styles.itemStatus}>Статус: {statusLabel(item.status)}</Text>

              {item.status === 'pending' && (
                <View style={styles.actionsRow}>
                  {tab === 'incoming' ? (
                    <>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.acceptBtn]}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleAccept(item.id);
                        }}
                        disabled={processingId === item.id}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.actionText}>Принять</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.declineBtn]}
                        onPress={(e) => {
                          e.stopPropagation();
                          handleDecline(item.id);
                        }}
                        disabled={processingId === item.id}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.actionText}>Отклонить</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.withdrawBtn]}
                      onPress={(e) => {
                        e.stopPropagation();
                        handleWithdraw(item.id);
                      }}
                      disabled={processingId === item.id}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.actionText, styles.withdrawText]}>Отозвать</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator color={theme.colors.accent} style={{ marginTop: 24 }} />
            ) : (
              <Text style={styles.empty}>
                {tab === 'incoming' ? 'Входящих заявок нет' : 'Исходящих заявок нет'}
              </Text>
            )
          }
          showsVerticalScrollIndicator={false}
        />
      </View>
    </ScreenBackground>
  );
}

function createStyles({ colors, radii, shadows, typography }: AppTheme) {
  return StyleSheet.create({
    shell: {
      flex: 1,
      minHeight: 0,
      paddingHorizontal: 16,
      paddingTop: 0,
    },
    tabs: {
      flexDirection: 'row',
      padding: 6,
      marginBottom: 12,
      ...shadows.soft,
    },
    tab: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: radii.button,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabActive: {
      backgroundColor: colors.accentDeep,
    },
    tabText: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.textPrimary,
    },
    tabTextActive: {
      color: colors.textOnAccent,
    },
    listFlex: {
      flex: 1,
    },
    list: {
      paddingBottom: 120,
    },
    item: {
      padding: 14,
      marginBottom: 10,
      ...shadows.soft,
    },
    itemTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: 6,
    },
    itemMeta: { fontSize: 13, color: colors.textSecondary, marginBottom: 2 },
    itemStatus: { fontSize: 13, color: colors.textMuted, marginTop: 4, marginBottom: 8 },
    actionsRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
    actionBtn: {
      flex: 1,
      borderRadius: radii.button,
      paddingVertical: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    acceptBtn: { backgroundColor: colors.accentDeep },
    declineBtn: { backgroundColor: colors.danger },
    withdrawBtn: {
      backgroundColor: colors.cardGlassMid,
      borderWidth: 1,
      borderColor: colors.borderGlass,
    },
    actionText: { color: colors.textOnAccent, fontSize: 13, fontWeight: '700' },
    withdrawText: { color: colors.textPrimary },
    empty: {
      textAlign: 'center',
      color: colors.textMuted,
      marginTop: 24,
      fontSize: 15,
    },
  });
}
