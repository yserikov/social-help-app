import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon, { Icons } from '../components/Icons';
import { getNotifications, acceptJoinRequest, declineJoinRequest } from '../api/api';

interface NotificationItem {
  id: number;
  title: string;
  body?: string;
  type: string;
  created_at: string;

  request_id?: number;
  requester_id?: number;
  requester_username?: string;
}

export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await getNotifications();
        setItems(Array.isArray(data) ? data : []);
      } catch (e) {
        Alert.alert('Ошибка', 'Не удалось загрузить уведомления');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const acceptRequest = async (requestId: number) => {
    try {
      setProcessingId(requestId);
      await acceptJoinRequest(requestId);
      setItems(prev => prev.filter(n => n.request_id !== requestId));
      Alert.alert('Готово', 'Заявка принята');
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось принять заявку');
    } finally {
      setProcessingId(null);
    }
  };

  const declineRequest = async (requestId: number) => {
    try {
      setProcessingId(requestId);
      await declineJoinRequest(requestId);
      setItems(prev => prev.filter(n => n.request_id !== requestId));
      Alert.alert('Готово', 'Заявка отклонена');
    } catch (e) {
      Alert.alert('Ошибка', 'Не удалось отклонить заявку');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return <ActivityIndicator style={{ flex: 1 }} size="large" />;
  }

  return (
    <View style={styles.container}>
      <View style={[styles.bgBlob, styles.bgBlobBlue]} />
      <View style={[styles.bgBlob, styles.bgBlobPink]} />
      <View style={[styles.bgBlob, styles.bgBlobPeach]} />

      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.headerIconButton}
            activeOpacity={0.7}
          >
            <Icon type={Icons.Feather} name="chevron-left" color="#0b3a5b" size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Уведомления</Text>
        </View>
        <View style={styles.headerActions} />
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.id.toString()}
        renderItem={({ item }) => {
          const isJoinRequest = item.type === 'join_request' && item.request_id;
          const username =
            item.requester_username ||
            (item.requester_id ? `Пользователь ${item.requester_id}` : 'Пользователь');

          return (
            <View style={styles.card}>
              <Text style={styles.title}>{item.title}</Text>

              <Text style={styles.body}>
                {isJoinRequest
                  ? `${username} хочет присоединиться к событию`
                  : item.body}
              </Text>

              <Text style={styles.date}>
                {new Date(item.created_at).toLocaleString('ru-RU')}
              </Text>

              {isJoinRequest ? (
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.btn, styles.accept]}
                    onPress={() => acceptRequest(item.request_id!)}
                    disabled={processingId === item.request_id}
                  >
                    <Text style={styles.btnText}>Принять</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.btn, styles.decline]}
                    onPress={() => declineRequest(item.request_id!)}
                    disabled={processingId === item.request_id}
                  >
                    <Text style={styles.btnText}>Отклонить</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconContainer}>
              <Icon type={Icons.Feather} name="bell-off" color="#6ea7cf" size={52} />
            </View>
            <Text style={styles.emptyTitle}>Уведомлений нет</Text>
            <Text style={styles.empty}>Когда появятся, они будут здесь</Text>
          </View>
        }
        contentContainerStyle={[styles.list, items.length === 0 && styles.listEmpty]}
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

  list: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 20,
  },
  listEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },

  card: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 22,
    elevation: 3,
  },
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    width: 34,
  },
  headerIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    marginRight: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  title: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0b3a5b',
    marginBottom: 6,
  },

  body: {
    fontSize: 13,
    color: '#4f7c98',
    lineHeight: 18,
    marginBottom: 8,
  },

  date: {
    fontSize: 11,
    color: '#5a86a3',
    marginBottom: 8,
  },

  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },

  btn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },

  accept: {
    backgroundColor: '#168bd6',
  },

  decline: {
    backgroundColor: '#ff5e57',
  },

  btnText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },

  empty: {
    color: '#4f7c98',
    fontSize: 15,
    textAlign: 'center',
  },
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
});
