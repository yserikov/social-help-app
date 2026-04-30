// ChatScreen.tsx
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView,
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';

import Icon, { Icons } from '../components/Icons';
import { getChats, getChatMessages, sendMessageToChat, getProfile } from '../api/api';

type Chat = {
  id: number;
  event_id: number;
  event_name: string;
  created_at: string;
};

type Message = {
  id: number;
  chat_id: number;
  user_id: number;
  text: string;
  created_at: string;
  user: {
    id: number;
    username: string;
  };
};

const ChatScreen = () => {
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatsLoading, setChatsLoading] = useState<boolean>(true);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messagesLoading, setMessagesLoading] = useState<boolean>(false);
  const [newMessage, setNewMessage] = useState<string>('');

  const listRef = useRef<FlatList<Message>>(null);
  const isChatOpened = useMemo(() => activeChat !== null, [activeChat]);

  const loadChats = useCallback(async () => {
    try {
      setChatsLoading(true);
      const data = await getChats();
      setChats(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error('Ошибка при загрузке чатов:', e);
      setChats([]);
    } finally {
      setChatsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (chatId: number) => {
    try {
      setMessagesLoading(true);
      const data = await getChatMessages(chatId);
      const arr = Array.isArray(data) ? data : [];
      setMessages(arr.slice().reverse());
    } catch (e) {
      console.error('Ошибка при загрузке сообщений:', e);
      Alert.alert('Ошибка', 'Не удалось загрузить сообщения');
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  useEffect(() => {
    (async () => {
      try {
        const profile = await getProfile();
        setCurrentUserId(typeof profile?.id === 'number' ? profile.id : null);
      } catch (e) {
        console.error('Ошибка при загрузке профиля для чата:', e);
        setCurrentUserId(null);
      }
    })();
  }, []);

  useEffect(() => {
    if (activeChat) {
      loadMessages(activeChat.id);
    }
  }, [activeChat, loadMessages]);

  const openChat = (chat: Chat) => setActiveChat(chat);

  const goBackToChats = () => {
    setActiveChat(null);
    setMessages([]);
    setNewMessage('');
  };

  const handleSendMessage = async () => {
    if (!activeChat) return;

    const text = newMessage.trim();
    if (!text) return;

    try {
      await sendMessageToChat(activeChat.id, text);
      setNewMessage('');
      await loadMessages(activeChat.id);
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    } catch (e) {
      console.error('Ошибка при отправке сообщения:', e);
      Alert.alert('Ошибка', 'Не удалось отправить сообщение');
    }
  };

  const renderChatItem = ({ item }: { item: Chat }) => (
    <TouchableOpacity style={styles.chatItem} onPress={() => openChat(item)} activeOpacity={0.7}>
      <View style={styles.chatAvatar}>
        <Text style={styles.chatAvatarText}>{item.event_name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.chatInfo}>
        <Text style={styles.chatTitle} numberOfLines={1}>{item.event_name}</Text>
        <Text style={styles.chatSub} numberOfLines={1}>Чат события</Text>
      </View>
    </TouchableOpacity>
  );

  const renderMessageItem = ({ item }: { item: Message }) => {
    const username = item.user?.username ?? 'Неизвестный';
    const isMyMessage = currentUserId !== null && item.user_id === currentUserId;

    if (!item.user) {
      console.warn('Сообщение без user:', item);
    }

    const messageTime = new Date(item.created_at).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });

    return (
      <View style={[styles.messageWrapper, isMyMessage && styles.messageWrapperMy]}>
        <View style={[styles.messageBubble, isMyMessage ? styles.bubbleMy : styles.bubbleOther]}>
          {!isMyMessage && <Text style={styles.messageUsername}>{username}</Text>}
          <Text style={[styles.messageText, isMyMessage && styles.messageTextMy]}>{item.text}</Text>
          <Text style={[styles.messageTime, isMyMessage && styles.messageTimeMy]}>{messageTime}</Text>
        </View>
      </View>
    );
  };

  if (!isChatOpened) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={[styles.bgBlob, styles.bgBlobBlue]} />
        <View style={[styles.bgBlob, styles.bgBlobPink]} />
        <View style={[styles.bgBlob, styles.bgBlobPeach]} />

        <View style={styles.header}>
          <Text style={styles.headerTitle}>Чаты</Text>
          <View style={styles.headerActions} />
        </View>
        {chatsLoading ? (
          <ActivityIndicator style={{ flex: 1 }} size="large" color="#007bff" />
        ) : (
          <FlatList
            data={Array.isArray(chats) ? chats : []}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderChatItem}
            contentContainerStyle={chats.length ? undefined : styles.emptyContainer}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconContainer}>
                  <Icon type={Icons.Feather} name="message-circle" color="#6ea7cf" size={52} />
                </View>
                <Text style={styles.emptyTitle}>Нет чатов</Text>
                <Text style={styles.emptyText}>Когда появятся, они будут здесь</Text>
              </View>
            }
          />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={[styles.bgBlob, styles.bgBlobBlue]} />
      <View style={[styles.bgBlob, styles.bgBlobPink]} />
      <View style={[styles.bgBlob, styles.bgBlobPeach]} />

      <View style={styles.chatHeader}>
        <TouchableOpacity onPress={goBackToChats} style={styles.headerIconButton} activeOpacity={0.7}>
          <Text style={styles.backArrow}>←</Text>
        </TouchableOpacity>
        <Text style={styles.chatHeaderTitle} numberOfLines={1}>{activeChat?.event_name}</Text>
        <View style={styles.headerIconButton}>
          <Text style={styles.chatHeaderAvatarText}>{activeChat?.event_name.charAt(0).toUpperCase()}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={styles.messagesBackground}>
          {messagesLoading ? (
            <ActivityIndicator style={{ flex: 1 }} size="large" color="#007bff" />
          ) : (
            <FlatList
              ref={listRef}
              data={Array.isArray(messages) ? messages : []}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderMessageItem}
              inverted
              contentContainerStyle={styles.messagesList}
              ListEmptyComponent={
                <View style={styles.emptyMessagesContainer}>
                  <View style={styles.emptyIconContainer}>
                    <Icon type={Icons.Feather} name="message-square" color="#6ea7cf" size={44} />
                  </View>
                  <Text style={styles.emptyText}>Сообщений пока нет</Text>
                </View>
              }
            />
          )}
        </View>

        <View style={styles.inputContainer}>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={newMessage}
              onChangeText={setNewMessage}
              placeholder="Сообщение"
              placeholderTextColor="#999"
              multiline
              maxLength={1000}
            />
            <TouchableOpacity 
              style={[styles.sendBtn, !newMessage.trim() && styles.sendBtnDisabled]} 
              onPress={handleSendMessage} 
              activeOpacity={0.7}
              disabled={!newMessage.trim()}
            >
              <Text style={styles.sendText}>➤</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default ChatScreen;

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

  // Header для списка чатов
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
  headerIconButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    marginLeft: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  // Список чатов
  chatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginHorizontal: 14,
    marginBottom: 10,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
  chatAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  chatAvatarText: {
    color: '#0b3a5b',
    fontSize: 20,
    fontWeight: '600',
  },
  chatInfo: {
    flex: 1,
  },
  chatTitle: { 
    fontSize: 17, 
    fontWeight: '600', 
    color: '#0b3a5b',
    marginBottom: 2,
  },
  chatSub: {
    fontSize: 15,
    color: '#4f7c98'
  },

  // Header чата
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  backBtn: {
    padding: 0,
    marginRight: 0,
  },
  backArrow: {
    fontSize: 22,
    color: '#0b3a5b',
    fontWeight: '500',
    lineHeight: 24,
  },
  chatHeaderAvatarText: {
    color: '#0b3a5b',
    fontSize: 16,
    fontWeight: '600',
  },
  chatHeaderTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0b3a5b',
    flex: 1,
    marginHorizontal: 8,
  },

  // Фон сообщений (как в Telegram)
  messagesBackground: {
    flex: 1,
    backgroundColor: 'transparent',
    marginTop: 10,
  },
  messagesList: { 
    paddingHorizontal: 8,
    paddingVertical: 12,
  },

  // Сообщения
  messageWrapper: {
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageWrapperMy: {
    justifyContent: 'flex-end',
  },

  messageBubble: {
    maxWidth: '75%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 18,
    position: 'relative',
  },
  bubbleOther: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.58)',
    borderBottomLeftRadius: 4,
    alignSelf: 'flex-start',
  },
  bubbleMy: {
    backgroundColor: 'rgba(22,139,214,0.92)',
    borderBottomRightRadius: 4,
    alignSelf: 'flex-end',
  },

  messageUsername: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007bff',
    marginBottom: 2,
  },
  messageText: { 
    fontSize: 16, 
    color: '#0b3a5b',
    lineHeight: 20,
  },
  messageTextMy: {
    color: '#fff',
  },
  messageTime: { 
    fontSize: 12, 
    color: '#4f7c98',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  messageTimeMy: {
    color: 'rgba(255, 255, 255, 0.7)',
  },

  // Поле ввода
  inputContainer: {
    marginHorizontal: 14,
    marginTop: 6,
    marginBottom: 10,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    minHeight: 36,
    maxHeight: 100,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    fontSize: 16,
    color: '#0b3a5b',
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#007bff',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  sendBtnDisabled: {
    backgroundColor: '#c7c7cc',
  },
  sendText: { 
    color: '#fff', 
    fontSize: 20,
    fontWeight: '600',
  },

  // Empty states
  emptyContainer: { 
    flexGrow: 1, 
    justifyContent: 'center', 
    alignItems: 'center', 
    padding: 20 
  },
  emptyMessagesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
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
    color: '#4f7c98',
    fontSize: 15,
    textAlign: 'center',
  },
});