import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  FlatList,
  Platform,
} from 'react-native';
import { CommonActions, useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import axios from 'axios';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon, { Icons } from '../components/Icons';
import LiquidGlass from '../components/LiquidGlass';
import ScreenBackground from '../components/ScreenBackground';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

import {
  getProfile,
  isDevLoginEnabled,
  logoutUser,
  uploadAvatar,
  getRespondedEvents,
  unrespondFromEvent,
  API_URL,
  getInterests,
  getMyInterests,
  setMyInterests,
} from '../api/api';

type RootStackParamList = {
  Login: undefined;
  Applications: undefined;
  Settings: undefined;
};

type NavProp = StackNavigationProp<RootStackParamList>;

interface Profile {
  id: number;
  email: string;
  avatar: string | null;
}

interface EventItem {
  id: number;
  name: string;
  date_time: string;
  img_link?: string;
  description?: string;
}

type Interest = { id: number; name: string };

export default function ProfileScreen() {
  const navigation = useNavigation<NavProp>();
  const theme = useAppTheme();
  const styles = useMemo(() => createProfileStyles(theme), [theme.themeId]);

  const [profile, setProfile] = useState<Profile>({
    id: 0,
    email: '',
    avatar: null,
  });

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingEvents, setLoadingEvents] = useState(true);

  const [showEvents, setShowEvents] = useState(false);

  // ✅ интересы
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [myInterests, setMyInterestsState] = useState<Set<number>>(new Set());
  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [savingInterests, setSavingInterests] = useState(false);
  const [loadingInterests, setLoadingInterests] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const myInterestNames = useMemo(() => {
    const map = new Map(allInterests.map(i => [i.id, i.name]));
    return Array.from(myInterests)
      .map(id => map.get(id))
      .filter(Boolean) as string[];
  }, [allInterests, myInterests]);

  const uiEventsCount = events.length;

  useEffect(() => {
    (async () => {
      try {
        const token = await AsyncStorage.getItem('token');
        if (token) axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;

        const user = await getProfile();
        setProfile({
          id: user.id,
          email: user.email,
          avatar: user.avatar_link || null,
        });
      } catch (err) {
        console.error(err);
        Alert.alert('Ошибка', 'Не удалось загрузить профиль');
      } finally {
        setLoadingProfile(false);
      }

      try {
        const respEvents = await getRespondedEvents();
        setEvents(respEvents);
      } catch (err) {
        console.error(err);
        Alert.alert('Ошибка', 'Не удалось загрузить откликнутые события');
      } finally {
        setLoadingEvents(false);
      }

      // ✅ загрузка интересов
      try {
        setLoadingInterests(true);
        const [all, mine] = await Promise.all([getInterests(), getMyInterests()]);
        const allList = Array.isArray(all) ? all : Array.isArray((all as any)?.interests) ? (all as any).interests : [];
        const normalizedAll = Array.isArray(allList)
          ? allList.map((i: any) => ({ ...i, id: Number(i.id) })).filter((i: Interest) => Number.isFinite(i.id))
          : [];
        const normalizedMine = Array.isArray(mine)
          ? mine.map((id: any) => Number(id)).filter((id: number) => Number.isFinite(id))
          : [];
        setAllInterests(normalizedAll);
        setMyInterestsState(new Set(normalizedMine));
      } catch (e) {
        console.error(e);
        Alert.alert('Ошибка', 'Не удалось загрузить интересы');
      } finally {
        setLoadingInterests(false);
      }
    })();
  }, []);

  const buildImageUrl = (img?: string) => {
    if (!img) return 'https://via.placeholder.com/100';
    if (img.startsWith('blob:') || img.startsWith('file:')) return img;
    if (img.includes('://')) return img;
    const base = API_URL.replace(/\/+$/, '');
    const path = img.startsWith('/') ? img : `/${img}`;
    return `${base}${path}`;
  };

  const uploadAvatarFile = async (source: File | string, previewUri?: string) => {
    if (previewUri) {
      setProfile(prev => ({ ...prev, avatar: previewUri }));
    }
    setUploadingAvatar(true);
    try {
      const updated = await uploadAvatar(source);
      setProfile(prev => ({
        ...prev,
        avatar: updated.avatar_link || prev.avatar,
      }));
    } catch (err) {
      console.error(err);
      Alert.alert('Ошибка', 'Не удалось обновить аватар');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const pickImage = async () => {
    if (uploadingAvatar) return;

    if (Platform.OS === 'web') {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.8,
        });

        if (!result.canceled && result.assets?.length) {
          const asset = result.assets[0] as { uri?: string; file?: File };
          const file = asset.file ?? null;
          const preview = asset.uri || (file ? URL.createObjectURL(file) : null);
          if (file) {
            await uploadAvatarFile(file, preview || undefined);
          } else if (preview) {
            const res = await fetch(preview);
            const blob = await res.blob();
            const converted = new File([blob], 'avatar.jpg', { type: blob.type || 'image/jpeg' });
            await uploadAvatarFile(converted, preview);
          }
          return;
        }
      } catch (e) {
        console.warn('expo web picker failed, fallback to input:', e);
      }

      if (typeof document === 'undefined') return;
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.position = 'fixed';
      input.style.left = '-9999px';
      document.body.appendChild(input);

      input.onchange = async () => {
        const file = input.files?.[0];
        document.body.removeChild(input);
        if (!file) return;

        await uploadAvatarFile(file, URL.createObjectURL(file));
      };

      input.click();
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Отказано в доступе', 'Разрешите доступ к галерее');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets.length > 0) {
      const uri = result.assets[0].uri;
      await uploadAvatarFile(uri, uri);
    }
  };

  const handleUnrespond = async (eventId: number) => {
    try {
      await unrespondFromEvent(eventId);
      setEvents(prev => prev.filter(e => e.id !== eventId));
    } catch (err) {
      console.error(err);
      Alert.alert('Ошибка', 'Не удалось отозвать отклик');
    }
  };

  const toggleInterest = (id: number) => {
    const normalizedId = Number(id);
    if (!Number.isFinite(normalizedId)) return;
    setMyInterestsState(prev => {
      const s = new Set(prev);
      if (s.has(normalizedId)) s.delete(normalizedId);
      else s.add(normalizedId);
      return s;
    });
  };

  const saveInterests = async () => {
    try {
      setSavingInterests(true);
      const ids = Array.from(myInterests).map((id) => Number(id)).filter((id) => Number.isFinite(id));

      if (ids.length === 0) {
        Alert.alert('Выберите интересы', 'Нужно выбрать хотя бы один интерес');
        return;
      }
      if (ids.length > 15) {
        Alert.alert('Слишком много', 'Выберите до 15 интересов');
        return;
      }

      await setMyInterests(ids);
      setInterestModalOpen(false);
      Alert.alert('Готово', 'Интересы сохранены');
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось сохранить интересы');
    } finally {
      setSavingInterests(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Login' }],
        })
      );
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', 'Не удалось выйти из аккаунта');
    }
  };

  if (loadingProfile) {
    return (
      <ScreenBackground>
        <View style={[styles.scroll, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color={theme.colors.accent} />
        </View>
      </ScreenBackground>
    );
  }

  return (
    <>
      <ScreenBackground>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Шапка профиля */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.settingsBtn}
            onPress={() => navigation.navigate('Settings')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.75}
          >
            <Icon type={Icons.Feather} name="settings" size={20} color={theme.colors.textPrimary} />
          </TouchableOpacity>

          <TouchableOpacity onPress={pickImage} activeOpacity={0.8} disabled={uploadingAvatar}>
            <View style={styles.avatarContainer}>
              <Image
                source={{ uri: buildImageUrl(profile.avatar || undefined) }}
                style={styles.avatar}
              />
              {uploadingAvatar ? (
                <View style={styles.avatarLoading}>
                  <ActivityIndicator color="#fff" />
                </View>
              ) : null}
              <View style={styles.editBadge}>
                <Text style={styles.editIcon}>✎</Text>
              </View>
            </View>
          </TouchableOpacity>

          <Text style={styles.username}>{profile.email.split('@')[0]}</Text>
          <Text style={styles.email}>{profile.email}</Text>

          {/* Статистика */}
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{uiEventsCount}</Text>
              <Text style={styles.statLabel}>События</Text>
            </View>
          </View>
        </View>

        {/* ✅ Чипы интересов под шапкой */}
        <View style={styles.interestsPreview}>
          <View style={styles.interestsPreviewHeader}>
            <Text style={styles.interestsPreviewTitle}>Мои интересы</Text>
            <TouchableOpacity
              onPress={() => setInterestModalOpen(true)}
              activeOpacity={0.7}
              style={styles.editInterestsBtn}
            >
              <Text style={styles.editInterestsText}>Изменить</Text>
            </TouchableOpacity>
          </View>

          {loadingInterests ? (
            <ActivityIndicator color={theme.colors.accent} style={{ marginTop: 8 }} />
          ) : myInterestNames.length > 0 ? (
            <View style={styles.chipsWrap}>
              {myInterestNames.slice(0, 8).map((name) => (
                <View key={name} style={styles.chip}>
                  <Text style={styles.chipText}>{name}</Text>
                </View>
              ))}
              {myInterestNames.length > 8 && (
                <View style={styles.chipMuted}>
                  <Text style={styles.chipText}>+{myInterestNames.length - 8}</Text>
                </View>
              )}
            </View>
          ) : (
            <Text style={styles.interestsEmpty}>
              Интересы не выбраны. Нажмите «Изменить», чтобы получать рекомендации.
            </Text>
          )}
        </View>

        {/* Меню действий */}
        <View style={styles.menuSection}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('Applications')}
            activeOpacity={0.7}
          >
            <View style={styles.menuIconContainer}>
              <Icon type={Icons.Feather} name="clipboard" color={theme.colors.accentDeep} size={20} />
            </View>
            <Text style={styles.menuText}>Заявки</Text>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setInterestModalOpen(true)}
            activeOpacity={0.7}
          >
            <View style={styles.menuIconContainer}>
              <Icon type={Icons.Feather} name="target" color={theme.colors.accentDeep} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuText}>Интересы</Text>
              <Text style={styles.menuSubtext}>
                {loadingInterests ? 'Загрузка...' : `${myInterestNames.length} выбрано`}
              </Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => {
              setShowEvents(!showEvents);
            }}
            activeOpacity={0.7}
          >
            <View style={styles.menuIconContainer}>
              <Icon type={Icons.Feather} name="calendar" color={theme.colors.accentDeep} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.menuText}>Откликнутые события</Text>
              <Text style={styles.menuSubtext}>{uiEventsCount} событий</Text>
            </View>
            <Text style={styles.menuArrow}>›</Text>
          </TouchableOpacity>

          {!isDevLoginEnabled && (
            <>
              <View style={styles.menuDivider} />
              <TouchableOpacity
                style={styles.menuItem}
                onPress={handleLogout}
                activeOpacity={0.7}
              >
                <View style={styles.menuIconContainer}>
                  <Icon type={Icons.Feather} name="log-out" color={theme.colors.danger} size={20} />
                </View>
                <Text style={[styles.menuText, styles.logoutText]}>Выйти из аккаунта</Text>
                <Text style={styles.menuArrow}>›</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Контент откликнутых событий */}
        {showEvents && (
          <View style={styles.contentSection}>
            <Text style={styles.sectionTitle}>Откликнутые события</Text>
            {loadingEvents ? (
              <ActivityIndicator style={{ marginTop: 20 }} color={theme.colors.accent} />
            ) : events.length > 0 ? (
              <View style={styles.eventsGrid}>
                {events.map((item) => (
                  <View key={item.id} style={styles.eventCard}>
                    <Image source={{ uri: buildImageUrl(item.img_link) }} style={styles.eventImage} />
                    <View style={styles.eventContent}>
                      <Text style={styles.eventTitle} numberOfLines={2}>
                        {item.name}
                      </Text>

                      {item.description ? (
                        <Text style={styles.eventDesc} numberOfLines={2}>
                          {item.description}
                        </Text>
                      ) : null}

                      <Text style={styles.eventDate}>
                        {new Date(item.date_time).toLocaleDateString('ru-RU')}
                      </Text>

                      <TouchableOpacity
                        style={styles.unrespondBtn}
                        onPress={() => handleUnrespond(item.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.unrespondText}>Отозвать</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.emptyText}>Вы пока ни на одно событие не откликнулись</Text>
            )}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      </ScreenBackground>

      {/* ✅ Модалка выбора интересов */}
      <Modal visible={interestModalOpen} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <LiquidGlass style={styles.modalCard} intensity={30} borderRadius={18} variant="frosted">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Выберите интересы</Text>
              <TouchableOpacity onPress={() => setInterestModalOpen(false)} activeOpacity={0.7}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Выбрано: {myInterests.size} (рекомендуем 3–10)
            </Text>
            <Text style={styles.modalHint}>
              Доступно интересов: {allInterests.length}
            </Text>

            {allInterests.length > 0 ? (
              <FlatList
                data={allInterests}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => {
                  const selected = myInterests.has(Number(item.id));
                  return (
                    <TouchableOpacity
                      style={[styles.interestRow, selected && styles.interestRowSelected]}
                      onPress={() => toggleInterest(item.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.interestName, selected && styles.interestNameSelected]}>
                        {item.name}
                      </Text>
                      <Icon
                        type={Icons.Feather}
                        name={selected ? 'check-circle' : 'circle'}
                        color={selected ? theme.colors.accentDeep : theme.colors.textMuted}
                        size={18}
                      />
                    </TouchableOpacity>
                  );
                }}
                ItemSeparatorComponent={() => <View style={styles.modalDivider} />}
                contentContainerStyle={{ paddingBottom: 12, flexGrow: 1 }}
              />
            ) : (
              <View style={styles.modalEmpty}>
                <Text style={styles.modalEmptyText}>
                  Список интересов пуст на сервере. Нужно добавить интересы в базу.
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={[styles.saveBtn, savingInterests && { opacity: 0.7 }]}
              onPress={saveInterests}
              disabled={savingInterests || allInterests.length === 0}
              activeOpacity={0.8}
            >
              {savingInterests ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Сохранить</Text>
              )}
            </TouchableOpacity>
          </LiquidGlass>
        </View>
      </Modal>
    </>
  );
}

function createProfileStyles(theme: AppTheme) {
  const { colors } = theme;
  return StyleSheet.create({
  scroll: { flex: 1, minHeight: 0 },
  scrollContent: { paddingBottom: 120, position: 'relative' },
  settingsBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.cardGlassMid,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },

  header: {
    backgroundColor: colors.cardGlass,
    marginHorizontal: 14,
    marginTop: 14,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    paddingTop: 28,
    paddingBottom: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  avatarContainer: { position: 'relative', marginBottom: 12 },
  avatar: { width: 100, height: 100, borderRadius: 50, backgroundColor: colors.imagePlaceholder },
  avatarLoading: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 50,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.accentDeep,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  editIcon: { color: '#fff', fontSize: 16, fontWeight: '700' },
  username: { fontSize: 24, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 },
  email: { fontSize: 15, color: colors.textSecondary, marginBottom: 20 },

  statsRow: { flexDirection: 'row', width: '100%', paddingHorizontal: 40, justifyContent: 'space-around', alignItems: 'center' },
  statItem: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.textPrimary, marginBottom: 2 },
  statLabel: { fontSize: 13, color: colors.textSecondary },
  statDivider: { width: 1, height: 32, backgroundColor: colors.borderGlass },

  interestsPreview: {
    backgroundColor: colors.cardGlass,
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    paddingHorizontal: 16,
    paddingVertical: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
  },
  interestsPreviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  interestsPreviewTitle: { fontSize: 17, fontWeight: '700', color: colors.textPrimary },
  editInterestsBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: colors.cardGlassMid,
    borderWidth: 1,
    borderColor: colors.borderGlass,
  },
  editInterestsText: { color: colors.accentDeep, fontWeight: '700' },
  interestsEmpty: { marginTop: 8, color: colors.textSecondary, fontSize: 14 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: {
    backgroundColor: colors.cardGlassMid,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.borderGlass,
  },
  chipMuted: { backgroundColor: colors.cardGlassStrong, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipText: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },

  menuSection: {
    backgroundColor: colors.cardGlass,
    marginTop: 14,
    marginHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
    overflow: 'hidden',
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, minHeight: 56 },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.cardGlassMid,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuText: { flex: 1, fontSize: 17, color: colors.textPrimary },
  logoutText: { color: colors.danger, fontWeight: '600' },
  menuSubtext: { fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  menuArrow: { fontSize: 24, color: colors.textSecondary, fontWeight: '300' },
  menuDivider: { height: 1, backgroundColor: colors.divider, marginLeft: 68 },

  contentSection: { marginTop: 14, paddingHorizontal: 14 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: colors.textPrimary, marginBottom: 12 },
  eventsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  eventCard: {
    backgroundColor: colors.cardGlass,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    overflow: 'hidden',
    width: '48%',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 22,
    elevation: 3,
  },
  eventImage: { width: '100%', height: 100, backgroundColor: colors.imagePlaceholder },
  eventContent: { padding: 12 },
  eventTitle: { fontSize: 15, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, lineHeight: 18 },
  eventDesc: { fontSize: 13, color: colors.textSecondary, marginBottom: 8, lineHeight: 16 },
  eventDate: { fontSize: 12, color: colors.textSecondary, marginBottom: 12 },
  unrespondBtn: { backgroundColor: colors.accentDeep, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  unrespondText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  emptyText: { textAlign: 'center', color: colors.textSecondary, fontSize: 15, marginTop: 40 },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  modalCard: {
    backgroundColor: colors.cardGlassMid,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    paddingHorizontal: 16,
    paddingTop: 14,
    width: '100%',
    maxWidth: 520,
    maxHeight: '78%',
    minHeight: 340,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  modalClose: { fontSize: 22, color: colors.textSecondary, paddingHorizontal: 6, paddingVertical: 4 },
  modalSubtitle: { color: colors.textSecondary, marginBottom: 10 },
  modalHint: { color: colors.textSecondary, marginBottom: 10, fontSize: 12 },
  modalEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 24, paddingHorizontal: 12 },
  modalEmptyText: { color: colors.textSecondary, textAlign: 'center', fontSize: 14, lineHeight: 20 },
  interestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: colors.cardGlassMid,
    borderWidth: 1,
    borderColor: colors.borderGlassSoft,
  },
  interestRowSelected: { backgroundColor: 'rgba(192, 232, 255, 0.35)', borderColor: 'rgba(120,200,255,0.55)' },
  interestName: { flex: 1, fontSize: 16, color: colors.textPrimary },
  interestNameSelected: { fontWeight: '700' },
  modalDivider: { height: 1, backgroundColor: colors.divider },
  saveBtn: {
    backgroundColor: colors.accentDeep,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 18,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
}
