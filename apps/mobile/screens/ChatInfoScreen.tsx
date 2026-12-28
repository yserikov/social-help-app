import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Linking,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import Icon, { Icons } from '../components/Icons';
import ScreenBackground from '../components/ScreenBackground';
import { getChatMessages } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type ChatMember = {
  id: number;
  user_id: number;
  chat_id: number;
  joined_at: string;
  username?: string | null;
};

type RouteParams = {
  chatId: number;
  eventName: string;
  members?: ChatMember[];
};

type Message = {
  id: number;
  text: string;
  created_at: string;
  user?: { username?: string };
};

const URL_REGEX = /(https?:\/\/[^\s]+)/gi;

export default function ChatInfoScreen() {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { chatId, eventName, members = [] } = route.params as RouteParams;
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await getChatMessages(chatId);
        setMessages(Array.isArray(data) ? data : []);
      } catch {
        Alert.alert('Ошибка', 'Не удалось загрузить данные чата');
      } finally {
        setLoading(false);
      }
    })();
  }, [chatId]);

  const links = useMemo(() => {
    const out: string[] = [];
    for (const m of messages) {
      const matches = m.text?.match(URL_REGEX) || [];
      out.push(...matches);
    }
    return Array.from(new Set(out));
  }, [messages]);

  const mediaLinks = useMemo(
    () =>
      links.filter((u) =>
        /\.(jpg|jpeg|png|gif|webp|mp4|mov|avi|mkv)$/i.test(u)
      ),
    [links]
  );

  const fileLinks = useMemo(
    () =>
      links.filter((u) =>
        /\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|txt)$/i.test(u)
      ),
    [links]
  );

  const openUrl = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Ошибка', 'Не удалось открыть ссылку');
    }
  };

  if (loading) {
    return (
      <ScreenBackground>
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn} activeOpacity={0.7}>
            <Icon type={Icons.Feather} name="chevron-left" color={theme.colors.textPrimary} size={22} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>Информация о чате</Text>
          <View style={styles.headerBtn} />
        </View>

        <View style={styles.card}>
          <Text style={styles.eventName} numberOfLines={2}>{eventName}</Text>
          <Text style={styles.meta}>Участников: {members.length}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Участники</Text>
          {members.length === 0 ? (
            <Text style={styles.emptyText}>Нет данных об участниках</Text>
          ) : (
            <FlatList
              data={members}
              keyExtractor={(m) => String(m.id)}
              renderItem={({ item }) => (
                <View style={styles.row}>
                  <Icon type={Icons.Feather} name="user" color={theme.colors.accent} size={16} />
                  <Text style={styles.rowText}>{item.username || `Пользователь #${item.user_id}`}</Text>
                </View>
              )}
              scrollEnabled={false}
            />
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Медиа</Text>
          {mediaLinks.length === 0 ? <Text style={styles.emptyText}>Пока нет медиа</Text> : mediaLinks.slice(0, 8).map((u) => (
            <TouchableOpacity key={u} onPress={() => openUrl(u)} style={styles.linkRow} activeOpacity={0.7}>
              <Icon type={Icons.Feather} name="image" color={theme.colors.accent} size={16} />
              <Text style={styles.linkText} numberOfLines={1}>{u}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ссылки</Text>
          {links.length === 0 ? <Text style={styles.emptyText}>Пока нет ссылок</Text> : links.slice(0, 8).map((u) => (
            <TouchableOpacity key={u} onPress={() => openUrl(u)} style={styles.linkRow} activeOpacity={0.7}>
              <Icon type={Icons.Feather} name="link" color={theme.colors.accent} size={16} />
              <Text style={styles.linkText} numberOfLines={1}>{u}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Файлы</Text>
          {fileLinks.length === 0 ? <Text style={styles.emptyText}>Пока нет файлов</Text> : fileLinks.slice(0, 8).map((u) => (
            <TouchableOpacity key={u} onPress={() => openUrl(u)} style={styles.linkRow} activeOpacity={0.7}>
              <Icon type={Icons.Feather} name="file" color={theme.colors.accent} size={16} />
              <Text style={styles.linkText} numberOfLines={1}>{u}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </ScreenBackground>
  );
}

function createStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
    shell: { flex: 1, minHeight: 0, paddingHorizontal: 14, paddingBottom: 20 },
    loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 10,
      paddingBottom: 8,
    },
    headerBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.cardGlassMid,
      borderWidth: 1,
      borderColor: colors.borderGlassSoft,
    },
    headerTitle: { flex: 1, textAlign: 'center', color: colors.textPrimary, fontWeight: '800', fontSize: 20, marginHorizontal: 8 },
    card: {
      backgroundColor: colors.cardGlass,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.borderGlass,
      padding: 14,
      marginBottom: 10,
    },
    eventName: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 4 },
    meta: { color: colors.textSecondary, fontSize: 13 },
    section: {
      backgroundColor: colors.cardGlass,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.borderGlass,
      padding: 12,
      marginBottom: 10,
    },
    sectionTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700', marginBottom: 8 },
    emptyText: { color: colors.textMuted, fontSize: 13 },
    row: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    rowText: { marginLeft: 8, color: colors.textPrimary, fontSize: 14 },
    linkRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    linkText: { marginLeft: 8, color: colors.accentDeep, fontSize: 13, flex: 1 },
  });
}
