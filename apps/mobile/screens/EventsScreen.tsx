import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, Platform, Pressable, RefreshControl,
  ScrollView, StyleSheet, Text, TextInput, View, type ViewStyle,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from '../App';
import Icon, { Icons } from '../components/Icons';
import { useTabBarLayout } from '../constants/layout';
import { useAppTheme } from '../theme/AppThemeContext';
import { buildEventImageUrl } from '../utils/eventImageUrl';
import {
  addFavorite, createJoinRequest, getAuthToken, getEvents, getFavorites,
  getInterests, getPendingJoinEventIds, getRespondedEvents, removeFavorite,
  withdrawJoinRequest,
} from '../api/api';

interface EventItem {
  id: number;
  name: string;
  date_time: string;
  img_link?: string | null;
  address?: string | null;
  interest_ids?: number[];
}

type Interest = { id: number; name: string };
type DateFilter = 'all' | 'today' | 'tomorrow' | 'month';

const categories = [
  { id: 'all', label: 'Все', icon: 'view-grid-outline', color: '', tint: '', names: [] },
  { id: 'eco', label: 'Экология', icon: 'leaf', color: '#176332', tint: '#E4F2E6', names: ['Экология', 'Уборка территорий', 'Посадка деревьев'] },
  { id: 'animals', label: 'Животные', icon: 'paw', color: '#5439A5', tint: '#EFEBFA', names: ['Животные', 'Защита животных', 'Приюты для животных'] },
  { id: 'community', label: 'Помощь людям', icon: 'account-group-outline', color: '#1C5D97', tint: '#E6F2FC', names: ['Помощь пожилым', 'Социальное волонтёрство', 'Работа с детьми', 'Наставничество', 'Донорство', 'Медицинская помощь'] },
] as const;

const dates: { value: DateFilter; label: string }[] = [
  { value: 'all', label: 'Все даты' },
  { value: 'today', label: 'Сегодня' },
  { value: 'tomorrow', label: 'Завтра' },
  { value: 'month', label: 'Месяц' },
];

const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
const timeFormat = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const light = { background: '#EEF2F7', surface: '#F6F8FB', outline: '#FFFFFF', input: '#E4EAF0', ink: '#101421', muted: '#4C5766', green: '#176332', accent: '#21773B', tint: '#E1F0E5', shadow: '#506980', danger: '#A22A36' };
const dark = { background: '#121A20', surface: '#202B33', outline: '#394A51', input: '#25343D', ink: '#F3F7FA', muted: '#B9C9D0', green: '#A4E8B4', accent: '#24783E', tint: '#283D34', shadow: '#000000', danger: '#FFACB3' };

function eventDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Дата уточняется' : `${dateFormat.format(date)}, ${timeFormat.format(date)}`;
}

function EventPicture({ uri, foreground, background }: { uri: string | null; foreground: string; background: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, pictureStyles.frame, { backgroundColor: background }]}>
      {uri && failed !== uri ? (
        <Image source={{ uri }} resizeMode="cover" style={StyleSheet.absoluteFill} onError={() => setFailed(uri)} />
      ) : <Icon type={Icons.Feather} name="image" color={foreground} size={25} />}
    </View>
  );
}

const pictureStyles = StyleSheet.create({ frame: { justifyContent: 'center', alignItems: 'center' } });

export default function EventsScreen() {
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { themeId } = useAppTheme();
  const colors = themeId === 'dark' ? dark : light;
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { listPadAboveTabBar } = useTabBarLayout();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [total, setTotal] = useState(0);
  const [interests, setInterests] = useState<Interest[] | null>(null);
  const [search, setSearch] = useState('');
  const [date, setDate] = useState<DateFilter>('all');
  const [showDates, setShowDates] = useState(false);
  const [category, setCategory] = useState<(typeof categories)[number]['id']>('all');
  const [refreshKey, setRefreshKey] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [notice, setNotice] = useState('');
  const [responded, setResponded] = useState<Set<number>>(new Set());
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [favorites, setFavorites] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const filtered = Boolean(search.trim() || date !== 'all' || category !== 'all');
  const interestCatalogReady = interests !== null;

  const categoryIds = useMemo(() => {
    const ids = new Map((interests ?? []).map((interest) => [interest.name.toLowerCase(), interest.id]));
    return new Map(categories.map(({ id, names }) => [id, names.flatMap((name) => {
      const match = ids.get(name.toLowerCase());
      return match === undefined ? [] : [match];
    })]));
  }, [interests]);
  const interestFilter = (categoryIds.get(category) ?? []).join(',');

  const loadParticipation = useCallback(async () => {
    try {
      const [participation, stored, pendingIds] = await Promise.all([
        getRespondedEvents(), getFavorites(), getPendingJoinEventIds(),
      ]);
      setResponded(new Set((participation ?? []).map((event: EventItem) => event.id)));
      setFavorites(new Set((stored ?? []).map((event: EventItem) => event.id)));
      setPending(new Set(pendingIds ?? []));
    } catch (error) {
      console.warn('Не удалось обновить статусы событий', error);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadParticipation();
    let active = true;
    void getInterests().then((items) => {
      if (active) setInterests(Array.isArray(items) ? items : []);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [loadParticipation]));

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    const timer = setTimeout(async () => {
      try {
        if (category !== 'all' && !interestCatalogReady) throw new Error('Справочник направлений недоступен');
        const result = category !== 'all' && !interestFilter
          ? { events: [], total: 0 }
          : await getEvents({
            search: search.trim(), date_filter: date, interest_ids: interestFilter,
            offset: (pages - 1) * 20,
          });
        if (active) {
          setEvents((current) => {
            if (pages === 1) return result?.events ?? [];
            const ids = new Set(current.map((event) => event.id));
            return [...current, ...(result?.events ?? []).filter((event: EventItem) => !ids.has(event.id))];
          });
          setTotal(result?.total ?? 0);
        }
      } catch {
        if (active) {
          if (pages === 1) setEvents([]);
          setLoadError(true);
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }, search.trim() ? 200 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, date, pages, category, interestFilter, refreshKey, interestCatalogReady]);

  const refresh = () => {
    setRefreshing(true);
    setPages(1);
    setRefreshKey((key) => key + 1);
    void loadParticipation();
    void getInterests().then((items) => setInterests(Array.isArray(items) ? items : [])).catch(() => undefined);
  };

  const updateEvent = async (id: number, kind: 'favorite' | 'join') => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try {
      const state = kind === 'favorite' ? favorites : pending;
      const remove = state.has(id);
      if (kind === 'favorite') {
        await (remove ? removeFavorite(id) : addFavorite(id));
      } else {
        const token = await getAuthToken();
        await (remove ? withdrawJoinRequest(id, token) : createJoinRequest(id, token));
      }
      const update = kind === 'favorite' ? setFavorites : setPending;
      update((previous) => {
        const next = new Set(previous);
        if (remove) next.delete(id);
        else next.add(id);
        return next;
      });
    } catch {
      setNotice(kind === 'favorite' ? 'Не удалось обновить избранное.' : 'Не удалось обновить заявку.');
    } finally {
      setBusy(false);
    }
  };

  const featured = events[0];
  const renderEvent = (item: EventItem, prominent: boolean) => {
    const categoryTag = categories.slice(1).find(({ id }) =>
      (categoryIds.get(id) ?? []).some((interest) => item.interest_ids?.includes(interest)));
    const favorite = favorites.has(item.id);
    const joined = responded.has(item.id);
    const requested = pending.has(item.id);
    const photo = buildEventImageUrl(item.img_link);
    const featuredWithPhoto = Boolean(prominent && photo);
    const detail = () => navigation.navigate('EventDetail', { item });
    return (
      <View style={[styles.card, prominent && styles.featureCard]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Открыть событие ${item.name}`}
          onPress={detail}
          style={({ pressed }) => [prominent ? styles.featureLink : styles.cardLink, pressed && styles.pressed]}
        >
          {!prominent ? (
            <View style={styles.thumb}><EventPicture uri={photo} foreground={colors.green} background={colors.tint} /></View>
          ) : featuredWithPhoto ? (
            <>
              <EventPicture uri={photo} foreground={colors.green} background="#34483C" />
              <View pointerEvents="none" style={styles.photoShade} />
            </>
          ) : null}
          {prominent && categoryTag && (
            <View style={[styles.tag, styles.featureTag, { backgroundColor: categoryTag.tint }]}>
              <Icon type={Icons.MaterialCommunityIcons} name={categoryTag.icon} color={categoryTag.color} size={17} />
              <Text style={{ color: categoryTag.color, fontWeight: '600', fontSize: 13 }}>{categoryTag.label}</Text>
            </View>
          )}
          <View style={[styles.copy, prominent ? styles.featureCopy : styles.compactCopy]}>
            {!prominent && categoryTag && (
              <View style={[styles.tag, { backgroundColor: categoryTag.tint }]}>
                <Icon type={Icons.MaterialCommunityIcons} name={categoryTag.icon} color={categoryTag.color} size={14} />
                <Text style={{ color: categoryTag.color, fontWeight: '600', fontSize: 12 }}>{categoryTag.label}</Text>
              </View>
            )}
            <Text style={[styles.eventTitle, prominent && styles.featureTitle, featuredWithPhoto && styles.onPhoto]} numberOfLines={2}>{item.name}</Text>
            {([
              ['calendar', eventDate(item.date_time)],
              ['map-pin', item.address?.trim()],
            ] as const).map(([icon, text]) => !!text && (
              <View key={icon} style={styles.meta}>
                <Icon type={Icons.Feather} name={icon} color={featuredWithPhoto ? '#FFFFFF' : colors.muted} size={15} />
                <Text numberOfLines={prominent ? 1 : 2} style={[styles.metaText, featuredWithPhoto && styles.onPhoto]}>{text}</Text>
              </View>
            ))}
          </View>
          {prominent && (
            <View style={[styles.arrow, !featuredWithPhoto && styles.arrowPlain]}>
              <Icon type={Icons.Feather} name="arrow-right" color={featuredWithPhoto ? '#FFFFFF' : colors.green} size={20} />
            </View>
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favorite ? 'Убрать из избранного' : 'Добавить в избранное'}
          accessibilityState={{ selected: favorite, disabled: busy }}
          disabled={busy}
          onPress={() => void updateEvent(item.id, 'favorite')}
          style={({ pressed }) => [styles.favorite, pressed && styles.pressed]}
        >
          <Icon type={Icons.MaterialCommunityIcons} name={favorite ? 'bookmark' : 'bookmark-outline'} color={favorite ? colors.green : colors.ink} size={22} />
        </Pressable>
        <View style={[styles.eventActions, prominent && styles.featureActions]}>
          {requested && !joined && <Text style={styles.pending}>Заявка на рассмотрении</Text>}
          {joined ? <Text style={styles.actionText}>Вы участвуете</Text> : (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => void updateEvent(item.id, 'join')}
              style={({ pressed }) => [styles.eventAction, pressed && styles.pressed]}
            >
              <Text style={styles.actionText}>{requested ? 'Отозвать заявку' : 'Подать заявку'}</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      <FlatList
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: listPadAboveTabBar }]}
        data={loading && pages === 1 ? [] : events.slice(1)}
        renderItem={({ item }) => renderEvent(item, false)}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.green} />}
        ListHeaderComponent={
          <View>
            <View style={styles.header}>
              <View style={styles.logo}><Icon type={Icons.MaterialCommunityIcons} name="sprout" color="#FFFFFF" size={32} /></View>
              <View style={styles.brand}>
                <Text accessibilityRole="header" style={styles.brandTitle}>Волонтёр</Text>
                <Text style={styles.brandNote}>Добрые дела рядом</Text>
              </View>
              <View style={styles.headerActions}>
                <Pressable accessibilityRole="button" accessibilityLabel="Уведомления" onPress={() => navigation.navigate('Notifications')} style={styles.iconButton}>
                  <Icon type={Icons.Feather} name="bell" color={colors.ink} size={21} />
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Профиль" onPress={() => navigation.navigate('Profile')} style={styles.iconButton}>
                  <Icon type={Icons.Feather} name="user" color={colors.ink} size={21} />
                </Pressable>
              </View>
            </View>

            <View style={styles.search}>
              <Icon type={Icons.Feather} name="map-pin" color={colors.ink} size={19} />
              <TextInput
                accessibilityLabel="Поиск по городу, адресу или названию"
                placeholder="Город, адрес или событие"
                placeholderTextColor={colors.muted}
                style={styles.input}
                value={search}
                onChangeText={(text) => { setPages(1); setSearch(text); }}
              />
              {!!search && (
                <Pressable accessibilityRole="button" accessibilityLabel="Очистить поиск" onPress={() => { setPages(1); setSearch(''); }} style={styles.searchAction}>
                  <Icon type={Icons.Feather} name="x" color={colors.muted} size={19} />
                </Pressable>
              )}
              <Pressable accessibilityRole="button" accessibilityLabel="Фильтр по дате" accessibilityState={{ expanded: showDates }} onPress={() => setShowDates(!showDates)} style={styles.searchAction}>
                <Icon type={Icons.Feather} name="sliders" color={date === 'all' ? colors.ink : colors.green} size={19} />
              </Pressable>
            </View>
            {showDates && (
              <View style={styles.dateOptions}>
                {dates.map((option) => (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: option.value === date }}
                    onPress={() => { setPages(1); setDate(option.value); setShowDates(false); }}
                    style={[styles.pill, option.value === date && styles.activePill]}
                  >
                    <Text style={[styles.pillText, option.value === date && styles.activeText]}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>События</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="На карте" onPress={() => navigation.navigate('Map', {})} style={styles.map}>
                <Text style={styles.actionText}>На карте</Text>
                <Icon type={Icons.Feather} name="chevron-right" color={colors.green} size={19} />
              </Pressable>
            </View>
            <ScrollView
              horizontal
              style={styles.filterScroll}
              contentContainerStyle={styles.filters}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {categories.map((option) => {
                const active = option.id === category;
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: active }}
                    onPress={() => { setPages(1); setCategory(option.id); }}
                    style={[styles.pill, active && styles.activePill]}
                  >
                    <Icon type={Icons.MaterialCommunityIcons} name={option.icon} size={19} color={active ? '#FFFFFF' : option.color || colors.ink} />
                    <Text style={[styles.pillText, active && styles.activeText]}>{option.label}</Text>
                  </Pressable>
                );
              })}
              <Pressable accessibilityRole="button" accessibilityLabel="Для вас" onPress={() => navigation.navigate('Recommended')} style={styles.pill}>
                <Icon type={Icons.Feather} name="star" color={colors.green} size={17} />
                <Text style={styles.pillText}>Для вас</Text>
              </Pressable>
            </ScrollView>

            {!!notice && <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text>}
            {featured && !(loading && pages === 1) && renderEvent(featured, true)}
          </View>
        }
        ListEmptyComponent={loading && pages === 1 ? (
          <View style={styles.empty}><ActivityIndicator accessibilityLabel="Загрузка событий" color={colors.green} /></View>
        ) : featured ? null : (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><Icon type={Icons.Feather} name={loadError ? 'alert-circle' : filtered ? 'search' : 'calendar'} color={colors.green} size={23} /></View>
            <Text style={styles.emptyTitle}>{loadError ? 'События не загрузились' : filtered ? 'Событий не найдено' : 'Пока нет событий'}</Text>
            <Text style={styles.emptyText}>{loadError ? 'Попробуйте обновить список.' : filtered ? 'Измените запрос или сбросьте фильтры.' : 'Создайте событие и пригласите волонтёров.'}</Text>
            <Pressable
              accessibilityRole="button"
              style={styles.emptyAction}
              onPress={loadError ? refresh : filtered ? () => { setPages(1); setSearch(''); setDate('all'); setCategory('all'); } : () => navigation.navigate('CreateEvent')}
            >
              <Text style={styles.activeText}>{loadError ? 'Повторить' : filtered ? 'Сбросить фильтры' : 'Создать событие'}</Text>
            </Pressable>
          </View>
        )}
        ListFooterComponent={events.length > 0 && events.length < total ? (
          <Pressable
            accessibilityRole="button"
            style={styles.more}
            disabled={loading}
            onPress={() => loadError ? setRefreshKey((key) => key + 1) : setPages((page) => page + 1)}
          >
            {loading ? <ActivityIndicator color={colors.green} /> : <Text style={styles.actionText}>{loadError ? 'Повторить загрузку' : 'Показать ещё'}</Text>}
          </Pressable>
        ) : null}
      />
    </View>
  );
}

function makeStyles(c: typeof light) {
  const raised = {
    backgroundColor: c.surface, borderWidth: 1, borderColor: c.outline, shadowColor: c.shadow,
    shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.13, shadowRadius: 9, elevation: 3,
  } as const;

  return StyleSheet.create({
    screen: { flex: 1, minHeight: 0, backgroundColor: c.background },
    scroll: { flex: 1, minHeight: 0 },
    content: { alignSelf: 'center', width: '100%', maxWidth: 780, paddingHorizontal: 15, paddingTop: 20 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 16 },
    logo: { width: 51, height: 51, borderRadius: 16, backgroundColor: c.accent, justifyContent: 'center', alignItems: 'center' },
    brand: { flex: 1, minWidth: 0 },
    brandTitle: { color: c.ink, fontWeight: '800', fontSize: 24, lineHeight: 28, letterSpacing: -0.5 },
    brandNote: { color: c.muted, fontSize: 12, marginTop: 1 },
    headerActions: { flexDirection: 'row', gap: 6 },
    iconButton: { ...raised, width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
    search: { backgroundColor: c.input, borderWidth: 1, borderColor: c.outline, borderRadius: 25, minHeight: 46, flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 4, gap: 8 },
    input: { flex: 1, minWidth: 0, color: c.ink, fontSize: 15, minHeight: 43 },
    searchAction: { width: 40, height: 43, alignItems: 'center', justifyContent: 'center' },
    dateOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
    sectionTitle: { color: c.ink, fontWeight: '800', fontSize: 30, letterSpacing: -0.8 },
    map: { minHeight: 44, alignItems: 'center', flexDirection: 'row', gap: 3, paddingLeft: 10 },
    filterScroll: { flexGrow: 0, marginBottom: 12 },
    filters: { gap: 7, alignItems: 'center', paddingTop: 3, paddingBottom: 9, paddingRight: 8 },
    pill: { ...raised, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, minHeight: 41, borderRadius: 23 },
    pillText: { color: c.ink, fontSize: 13, fontWeight: '600' },
    activePill: { backgroundColor: c.accent, borderColor: c.accent },
    activeText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
    card: { ...raised, borderRadius: 22, overflow: 'hidden', marginBottom: 12 },
    featureCard: { borderRadius: 23 },
    featureLink: { minHeight: 228, maxHeight: 390, aspectRatio: 1.46, alignSelf: 'stretch', justifyContent: 'flex-end', position: 'relative', overflow: 'hidden' },
    photoShade: {
      ...StyleSheet.absoluteFillObject,
      ...Platform.select({
        web: { backgroundImage: 'linear-gradient(180deg, transparent 36%, rgba(12,21,17,.42) 63%, rgba(12,21,17,.92) 100%)' } as ViewStyle,
        default: { top: '53%', backgroundColor: 'rgba(12,21,17,.73)' },
      }),
    },
    featureTag: { position: 'absolute', top: 12, left: 12 },
    tag: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 4, borderRadius: 15, paddingHorizontal: 8, paddingVertical: 4 },
    cardLink: { flexDirection: 'row', alignItems: 'center', padding: 10, paddingRight: 52, gap: 11 },
    thumb: { height: 86, width: 79, overflow: 'hidden', borderRadius: 13 },
    copy: { minWidth: 0, gap: 5 },
    compactCopy: { flex: 1 },
    featureCopy: { paddingHorizontal: 15, paddingBottom: 13, paddingRight: 66 },
    eventTitle: { color: c.ink, fontSize: 17, lineHeight: 21, fontWeight: '800' },
    featureTitle: { fontSize: 25, lineHeight: 29, letterSpacing: -0.45 },
    onPhoto: { color: '#FFFFFF' },
    meta: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
    metaText: { flex: 1, color: c.muted, fontSize: 13, lineHeight: 17 },
    favorite: { ...raised, position: 'absolute', top: 9, right: 9, borderRadius: 21, width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
    arrow: { position: 'absolute', bottom: 12, right: 12, width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(255,255,255,.55)', backgroundColor: 'rgba(255,255,255,.18)', justifyContent: 'center', alignItems: 'center' },
    arrowPlain: { backgroundColor: c.tint, borderColor: c.outline },
    eventActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 13, columnGap: 10 },
    featureActions: { paddingHorizontal: 15, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.input },
    eventAction: { minHeight: 41, justifyContent: 'center' },
    actionText: { color: c.green, fontWeight: '700', fontSize: 14 },
    pending: { color: c.muted, fontSize: 12 },
    empty: { ...raised, padding: 19, alignItems: 'flex-start', borderRadius: 21, gap: 8 },
    emptyIcon: { width: 43, height: 43, borderRadius: 14, backgroundColor: c.tint, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { fontSize: 20, fontWeight: '800', color: c.ink },
    emptyText: { color: c.muted, fontSize: 14, lineHeight: 21 },
    emptyAction: { backgroundColor: c.accent, paddingHorizontal: 14, minHeight: 44, borderRadius: 15, justifyContent: 'center', marginTop: 4 },
    more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    notice: { color: c.danger, paddingBottom: 9, fontSize: 14 },
    pressed: { opacity: 0.8 },
  });
}
