import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Modal,
  FlatList,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import Icon, { Icons } from '../components/Icons';
import LiquidGlass from '../components/LiquidGlass';
import ScreenBackground from '../components/ScreenBackground';
import { useAppTheme } from '../theme/AppThemeContext';
import type { ThemeColors } from '../theme/palettes';

import { API_URL, createEvent, getInterests } from '../api/api';

// -------------------- Types --------------------
type GeocodeSuggestion = {
  label: string;
  lat: string;
  lon: string;
};

// ✅ если у тебя тип Interest лежит в другом месте — импортни оттуда
type Interest = {
  id: number;
  name: string;
};

const formatDateInput = (date: Date) =>
  date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });

const formatTimeInput = (date: Date) =>
  date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

const parseDateInput = (value: string) => {
  const match = value.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (!match) return null;
  const [, dayRaw, monthRaw, yearRaw] = match;
  const day = Number(dayRaw);
  const month = Number(monthRaw);
  const year = Number(yearRaw);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  return parsed;
};

const parseTimeInput = (value: string) => {
  const match = value.trim().match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
};

const maskDateInput = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`;
};

const maskTimeInput = (value: string) => {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
};

// -------------------- AddressAutocomplete (fast) --------------------
function AddressAutocomplete({
  onSelect,
  styles,
  placeholderColor,
}: {
  onSelect: (coords: string, label: string) => void;
  styles: ReturnType<typeof createStyles>;
  placeholderColor: string;
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchSuggestions = useCallback((text: string) => {
    setQuery(text);
    setError(null);

    const q = text.trim().replace(/[,\s]+$/, '');

    if (timerRef.current) clearTimeout(timerRef.current);

    if (q.length < 3) {
      abortRef.current?.abort();
      setSuggestions([]);
      setLoading(false);
      return;
    }

    timerRef.current = setTimeout(async () => {
      const myReqId = ++reqIdRef.current;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const base = API_URL.replace(/\/+$/, '');
        const url = `${base}/geocode/search?q=${encodeURIComponent(q)}`;

        const res = await fetch(url, { signal: controller.signal });

        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !contentType.includes('application/json')) {
          const txt = await res.text();
          throw new Error(`Bad response: ${res.status} ${txt.slice(0, 120)}`);
        }

        const json = await res.json();
        const results: GeocodeSuggestion[] = Array.isArray(json?.results) ? json.results : [];

        if (myReqId !== reqIdRef.current) return;

        setSuggestions(results);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        console.warn('geocode fetch error:', e);

        if (myReqId === reqIdRef.current) {
          setError('Не удалось загрузить подсказки');
          setSuggestions([]);
        }
      } finally {
        if (myReqId === reqIdRef.current) setLoading(false);
      }
    }, 350);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  return (
    <View style={styles.autocompleteContainer}>
      <TextInput
        style={styles.input}
        placeholder="Адрес события"
        placeholderTextColor={placeholderColor}
        value={query}
        onChangeText={fetchSuggestions}
        autoCorrect={false}
        autoCapitalize="none"
      />

      {loading && <ActivityIndicator style={styles.loadingIndicator} size="small" />}
      {error && <Text style={styles.errorText}>{error}</Text>}

      {suggestions.length > 0 && (
        <View style={styles.suggestionsWrapper}>
          {suggestions.map((it, idx) => (
            <TouchableOpacity
              key={`${it.lat}_${it.lon}_${idx}`}
              style={styles.suggestionItem}
              onPress={() => {
                onSelect(`${it.lat},${it.lon}`, it.label);
                setQuery(it.label);
                setSuggestions([]);
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.suggestionText} numberOfLines={2}>
                {it.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

// -------------------- Screen --------------------
export default function CreateEventScreen() {
  const navigation = useNavigation<any>();
  const { colors, themeId } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [themeId]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [dateTime, setDateTime] = useState<Date | null>(null);
  const [dateInput, setDateInput] = useState('');
  const [timeInput, setTimeInput] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const [coords, setCoords] = useState('');
  const [addressLabel, setAddressLabel] = useState('');

  const [maxParticipants, setMaxParticipants] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [webImageFile, setWebImageFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ✅ interests
  const [allInterests, setAllInterests] = useState<Interest[]>([]);
  const [selectedInterests, setSelectedInterests] = useState<Set<number>>(new Set());
  const [interestsOpen, setInterestsOpen] = useState(false);
  const [loadingInterests, setLoadingInterests] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setLoadingInterests(true);
        const all = await getInterests();
        const allList = Array.isArray(all) ? all : Array.isArray((all as any)?.interests) ? (all as any).interests : [];
        const normalizedAll = Array.isArray(allList)
          ? allList.map((i: any) => ({ ...i, id: Number(i.id) })).filter((i: Interest) => Number.isFinite(i.id))
          : [];
        setAllInterests(normalizedAll);
      } catch (e) {
        console.error(e);
        Alert.alert('Ошибка', 'Не удалось загрузить интересы');
      } finally {
        setLoadingInterests(false);
      }
    })();
  }, []);

  const selectedInterestNames = useMemo(() => {
    const map = new Map(allInterests.map(i => [i.id, i.name]));
    return Array.from(selectedInterests)
      .map(id => map.get(id))
      .filter(Boolean) as string[];
  }, [allInterests, selectedInterests]);

  const toggleInterest = (id: number) => {
    const normalizedId = Number(id);
    if (!Number.isFinite(normalizedId)) return;
    setSelectedInterests(prev => {
      const s = new Set(prev);
      if (s.has(normalizedId)) s.delete(normalizedId);
      else s.add(normalizedId);
      return s;
    });
  };

  const dateTimeISO = useMemo(() => (dateTime ? dateTime.toISOString() : ''), [dateTime]);

  const onChangeDate = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowDatePicker(false);
      if (event.type !== 'set' || !selected) return;
    } else if (!selected) {
      return;
    }

    const current = dateTime ?? new Date();
    const next = new Date(current);
    next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
    setDateTime(next);
    setDateInput(formatDateInput(next));
    setTimeInput((prev) => prev || formatTimeInput(next));
  };

  const onChangeTime = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') {
      setShowTimePicker(false);
      if (event.type !== 'set' || !selected) return;
    } else if (!selected) {
      return;
    }

    const current = dateTime ?? new Date();
    const next = new Date(current);
    next.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
    setDateTime(next);
    setDateInput((prev) => prev || formatDateInput(next));
    setTimeInput(formatTimeInput(next));
  };

  const handleDateInputChange = (value: string) => {
    const masked = maskDateInput(value);
    setDateInput(masked);
    const parsed = parseDateInput(masked);
    if (!parsed) return;

    const current = dateTime ?? new Date();
    parsed.setHours(current.getHours(), current.getMinutes(), 0, 0);
    setDateTime(parsed);
    if (!timeInput) setTimeInput(formatTimeInput(parsed));
  };

  const handleTimeInputChange = (value: string) => {
    const masked = maskTimeInput(value);
    setTimeInput(masked);
    const parsed = parseTimeInput(masked);
    if (!parsed) return;

    const next = dateTime ? new Date(dateTime) : new Date();
    next.setHours(parsed.hours, parsed.minutes, 0, 0);
    setDateTime(next);
    if (!dateInput) setDateInput(formatDateInput(next));
  };

  const pickImage = async () => {
    if (Platform.OS === 'web') {
      try {
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: true,
          quality: 0.8,
        });

        if (!result.canceled && result.assets?.length) {
          const asset = result.assets[0] as any;
          setImageUri(asset.uri || null);
          setWebImageFile(asset.file ?? null);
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

      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) {
          document.body.removeChild(input);
          return;
        }
        setWebImageFile(file);
        setImageUri(URL.createObjectURL(file));
        document.body.removeChild(input);
      };

      input.click();
      return;
    }

    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Нет доступа', 'Нужно разрешение на галерею');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      setImageUri(result.assets[0].uri);
      setWebImageFile(null);
    }
  };

  const handleCreate = async () => {
    if (!name.trim() || !description.trim()) {
      Alert.alert('Ошибка', 'Введите название и описание');
      return;
    }
    if (!dateTimeISO) {
      Alert.alert('Ошибка', 'Выберите дату и время');
      return;
    }
    if (!coords) {
      Alert.alert('Ошибка', 'Выберите адрес из подсказок');
      return;
    }

    const interestIds = Array.from(selectedInterests).map((id) => Number(id)).filter((id) => Number.isFinite(id));
    if (interestIds.length === 0) {
      Alert.alert('Ошибка', 'Выберите хотя бы один интерес');
      return;
    }
    if (interestIds.length > 15) {
      Alert.alert('Слишком много', 'Выберите до 15 интересов');
      return;
    }

    const maxP = maxParticipants.trim() ? Number(maxParticipants.trim()) : undefined;
    if (maxParticipants.trim() && (Number.isNaN(maxP) || maxP! <= 0)) {
      Alert.alert('Ошибка', 'Макс. участников должен быть числом > 0');
      return;
    }

    const form = new FormData();
    form.append('name', name.trim());
    form.append('description', description.trim());
    form.append('date_time', dateTimeISO);
    form.append('coordinates', coords);

    if (maxP !== undefined) form.append('max_participants', String(maxP));

    // ✅ backend ждёт строку и делает json.loads(...)
    form.append('interest_ids', JSON.stringify(interestIds));

    // ✅ т.к. оплата убрана из UI — событие всегда бесплатное
    form.append('is_allowed_payment', 'false');

    if (Platform.OS === 'web' && webImageFile) {
      form.append('image', webImageFile, webImageFile.name);
    } else if (imageUri) {
      const filename = imageUri.split('/').pop() || `image_${Date.now()}.jpg`;
      form.append('image', { uri: imageUri, name: filename, type: 'image/jpeg' } as any);
    }

    try {
      setSubmitting(true);
      await createEvent(form);
      Alert.alert('Успех', 'Событие создано');
      navigation.goBack();
    } catch (e) {
      console.error(e);
      Alert.alert('Ошибка', (e as any)?.response?.data?.detail || 'Не удалось создать событие');
    } finally {
      setSubmitting(false);
    }
  };

  const InterestsPreview = () => {
    if (loadingInterests) {
      return <ActivityIndicator style={{ marginBottom: 12 }} />;
    }

    if (selectedInterestNames.length === 0) {
      return <Text style={styles.hint}>Интересы не выбраны. Нажмите «Выбрать».</Text>;
    }

    return (
      <View style={styles.chipsWrap}>
        {selectedInterestNames.slice(0, 10).map((n) => (
          <View key={n} style={styles.chip}>
            <Text style={styles.chipText}>{n}</Text>
          </View>
        ))}
        {selectedInterestNames.length > 10 && (
          <View style={styles.chipMuted}>
            <Text style={styles.chipText}>+{selectedInterestNames.length - 10}</Text>
          </View>
        )}
      </View>
    );
  };

  return (
    <>
      <ScreenBackground>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.kav}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={styles.headerIconButton}
                activeOpacity={0.7}
              >
                <Icon type={Icons.Feather} name="chevron-left" color={colors.textPrimary} size={22} />
              </TouchableOpacity>
              <Text style={styles.title}>Создать событие</Text>
            </View>
            <View style={styles.headerActions} />
          </View>

          <TextInput
            style={styles.input}
            placeholder="Название"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <TextInput
            style={[styles.input, styles.multiline]}
            placeholder="Описание"
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
          />

          {/* ✅ interests */}
          <View style={styles.interestsBlock}>
            <View style={styles.interestsHeaderRow}>
              <Text style={styles.interestsTitle}>Интересы события</Text>
              <TouchableOpacity
                style={styles.interestsBtn}
                onPress={() => setInterestsOpen(true)}
                activeOpacity={0.85}
                disabled={loadingInterests}
              >
                <Text style={styles.interestsBtnText} numberOfLines={1}>
                  {loadingInterests ? 'Загрузка…' : 'Выбрать'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.interestsSub}>Выбрано: {selectedInterests.size}</Text>
            <InterestsPreview />
          </View>
          <View style={styles.dtRow}>
            <View style={styles.dtButton}>
              <Text style={styles.dtLabel}>Дата</Text>
              <View style={styles.dtInputRow}>
                <TextInput
                  style={styles.dtInput}
                  placeholder="ДД.ММ.ГГГГ"
                  value={dateInput}
                  onChangeText={handleDateInputChange}
                  keyboardType="numeric"
                  maxLength={10}
                  autoCorrect={false}
                  placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity onPress={() => setShowDatePicker(true)} style={styles.dtIconButton} activeOpacity={0.75}>
                  <Icon type={Icons.Feather} name="calendar" color="#168bd6" size={18} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.dtButton}>
              <Text style={styles.dtLabel}>Время</Text>
              <View style={styles.dtInputRow}>
                <TextInput
                  style={styles.dtInput}
                  placeholder="ЧЧ:ММ"
                  value={timeInput}
                  onChangeText={handleTimeInputChange}
                  keyboardType="numeric"
                  maxLength={5}
                  autoCorrect={false}
                  placeholderTextColor={colors.textMuted}
                />
                <TouchableOpacity onPress={() => setShowTimePicker(true)} style={styles.dtIconButton} activeOpacity={0.75}>
                  <Icon type={Icons.Feather} name="clock" color="#168bd6" size={18} />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {Platform.OS === 'android' && showDatePicker && (
            <DateTimePicker
              value={dateTime ?? new Date()}
              mode="date"
              display="default"
              onChange={onChangeDate}
            />
          )}

          {Platform.OS === 'android' && showTimePicker && (
            <DateTimePicker
              value={dateTime ?? new Date()}
              mode="time"
              is24Hour
              display="default"
              onChange={onChangeTime}
            />
          )}

          <AddressAutocomplete
            styles={styles}
            placeholderColor={colors.textMuted}
            onSelect={(coordsStr, label) => {
              setCoords(coordsStr);
              setAddressLabel(label);
            }}
          />

          {addressLabel ? <Text style={styles.hint}>Выбрано: {addressLabel}</Text> : null}

          <TextInput
            style={styles.input}
            placeholder="Макс. участников"
            placeholderTextColor={colors.textMuted}
            value={maxParticipants}
            onChangeText={setMaxParticipants}
            keyboardType="number-pad"
          />

          <TouchableOpacity style={styles.inputButton} onPress={pickImage} activeOpacity={0.85}>
            <Text style={styles.inputButtonText}>
              {imageUri ? 'Изображение выбрано' : 'Выбрать изображение'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleCreate}
            disabled={submitting}
            activeOpacity={0.85}
          >
            <Text style={styles.submitText} numberOfLines={1}>{submitting ? 'Создаю…' : 'Создать событие'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.submitBtn, styles.cancelBtn]} onPress={() => navigation.goBack()} activeOpacity={0.85}>
            <Text style={styles.cancelText} numberOfLines={1}>Отмена</Text>
          </TouchableOpacity>

        </ScrollView>
      </KeyboardAvoidingView>
      </ScreenBackground>

      {/* ✅ Interests modal */}
      <Modal visible={interestsOpen} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <LiquidGlass style={styles.modalCard} intensity={30} borderRadius={18} variant="frosted">
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Выберите интересы</Text>
              <TouchableOpacity onPress={() => setInterestsOpen(false)} activeOpacity={0.7}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>Выбрано: {selectedInterests.size} (до 15)</Text>

            {loadingInterests ? (
              <ActivityIndicator style={{ paddingVertical: 20 }} />
            ) : (
              <FlatList
                data={allInterests}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => {
                  const selected = selectedInterests.has(item.id);
                  return (
                    <TouchableOpacity
                      style={[styles.interestRow, selected && styles.interestRowSelected]}
                      onPress={() => toggleInterest(item.id)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.interestName, selected && styles.interestNameSelected]}>{item.name}</Text>
                      <Icon
                        type={Icons.Feather}
                        name={selected ? 'check-circle' : 'circle'}
                        color={selected ? '#168bd6' : '#9eb8cb'}
                        size={18}
                      />
                    </TouchableOpacity>
                  );
                }}
                ItemSeparatorComponent={() => <View style={styles.modalDivider} />}
                contentContainerStyle={{ paddingBottom: 12 }}
              />
            )}

            <TouchableOpacity style={styles.saveBtn} onPress={() => setInterestsOpen(false)} activeOpacity={0.85}>
              <Text style={styles.saveBtnText}>Готово</Text>
            </TouchableOpacity>
          </LiquidGlass>
        </View>
      </Modal>

      {/* ✅ Date picker modal */}
      {Platform.OS !== 'android' && (
      <Modal
          visible={showDatePicker}
          animationType="fade"
          transparent
          onRequestClose={() => setShowDatePicker(false)}
        >
          <TouchableOpacity
            style={styles.pickerOverlay}
            activeOpacity={1}
            onPress={() => setShowDatePicker(false)}
          >
            <View style={{ width: '100%', maxWidth: 360 }} onStartShouldSetResponder={() => true}>
              <LiquidGlass style={styles.pickerCard} intensity={32} borderRadius={22} variant="frosted">
                <Text style={styles.pickerTitle}>Выберите дату</Text>
                <DateTimePicker
                  value={dateTime ?? new Date()}
                  mode="date"
                  display="spinner"
                  onChange={onChangeDate}
                  themeVariant="light"
                  style={styles.pickerInner}
                />
                <View style={styles.pickerActions}>
                  <TouchableOpacity
                    style={[styles.pickerBtn, styles.pickerBtnGhost]}
                    onPress={() => setShowDatePicker(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pickerBtnGhostText}>Отмена</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pickerBtn, styles.pickerBtnPrimary]}
                    onPress={() => setShowDatePicker(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pickerBtnPrimaryText}>Готово</Text>
                  </TouchableOpacity>
                </View>
              </LiquidGlass>
            </View>
          </TouchableOpacity>
        </Modal>

      )}

      {/* ✅ Time picker modal */}
      {Platform.OS !== 'android' && (
      <Modal
          visible={showTimePicker}
          animationType="fade"
          transparent
          onRequestClose={() => setShowTimePicker(false)}
        >
          <TouchableOpacity
            style={styles.pickerOverlay}
            activeOpacity={1}
            onPress={() => setShowTimePicker(false)}
          >
            <View style={{ width: '100%', maxWidth: 360 }} onStartShouldSetResponder={() => true}>
              <LiquidGlass style={styles.pickerCard} intensity={32} borderRadius={22} variant="frosted">
                <Text style={styles.pickerTitle}>Выберите время</Text>
                <DateTimePicker
                  value={dateTime ?? new Date()}
                  mode="time"
                  is24Hour
                  display="spinner"
                  onChange={onChangeTime}
                  themeVariant="light"
                  style={styles.pickerInner}
                />
                <View style={styles.pickerActions}>
                  <TouchableOpacity
                    style={[styles.pickerBtn, styles.pickerBtnGhost]}
                    onPress={() => setShowTimePicker(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pickerBtnGhostText}>Отмена</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.pickerBtn, styles.pickerBtnPrimary]}
                    onPress={() => setShowTimePicker(false)}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.pickerBtnPrimaryText}>Готово</Text>
                  </TouchableOpacity>
                </View>
              </LiquidGlass>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </>
  );
}

// -------------------- Styles --------------------
const FIELD_BG = 'rgba(255,255,255,0.2)';
const FIELD_BORDER = 'rgba(255,255,255,0.62)';
const PRIMARY = '#168bd6';

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  kav: { flex: 1, minHeight: 0 },
  content: { padding: 14, paddingBottom: 120, overflow: 'hidden' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    marginTop: 2,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  headerActions: {
    width: 34,
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: FIELD_BG,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    marginRight: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  title: { fontSize: 24, fontWeight: '800', color: colors.textPrimary, letterSpacing: 0.2, flexShrink: 1 },

  input: {
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    fontSize: 15,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top', paddingTop: 14 },

  interestsBlock: {
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  interestsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  interestsTitle: { fontSize: 15, color: colors.textPrimary, fontWeight: '700', flexShrink: 1 },
  interestsSub: { marginTop: 8, color: colors.textSecondary, fontSize: 12 },
  interestsBtn: {
    backgroundColor: 'rgba(255,255,255,0.32)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  interestsBtnText: { color: PRIMARY, fontWeight: '700', fontSize: 13 },
 
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: {
    backgroundColor: FIELD_BG,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  chipMuted: {
    backgroundColor: 'rgba(203, 223, 238, 0.6)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  chipText: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },

  dtRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  dtButton: {
    flex: 1,
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  dtLabel: { fontSize: 12, color: colors.textSecondary, marginBottom: 6, fontWeight: '700', letterSpacing: 0.3 },
  dtInputRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  dtInput: {
    flex: 1,
    minWidth: 0,
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 0,
    paddingRight: 44,
  },
  dtIconButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.34)',
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },

  hint: { color: colors.textSecondary, marginTop: -4, marginBottom: 12, fontSize: 12 },

  inputButton: {
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
  },
  inputButtonText: { color: colors.textPrimary, fontSize: 14, fontWeight: '600' },

  submitBtn: {
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    shadowColor: '#66b8f5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 3,
  },
  submitText: { color: '#0d6fb3', fontSize: 16, fontWeight: '800', letterSpacing: 0.35 },
  cancelBtn: {
    backgroundColor: FIELD_BG,
    borderColor: FIELD_BORDER,
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  cancelText: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  autocompleteContainer: { marginBottom: 12 },
  loadingIndicator: { position: 'absolute', right: 16, top: 16 },
  errorText: { color: '#ff5e57', marginBottom: 8 },
  suggestionsWrapper: {
    backgroundColor: FIELD_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    elevation: 3,
    maxHeight: 180,
    overflow: 'hidden',
    marginTop: -4,
  },
  suggestionItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.5)' },
  suggestionText: { fontSize: 14, color: colors.textPrimary },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  modalCard: {
    backgroundColor: FIELD_BG,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: FIELD_BORDER,
    paddingHorizontal: 18,
    paddingTop: 18,
    width: '100%',
    maxWidth: 520,
    maxHeight: '78%',
    minHeight: 340,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
  modalClose: { fontSize: 22, color: colors.textSecondary, paddingHorizontal: 6, paddingVertical: 4 },
  modalSubtitle: { color: colors.textSecondary, marginBottom: 12 },
  modalDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.4)' },

  interestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: FIELD_BG,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  interestRowSelected: { backgroundColor: 'rgba(192, 232, 255, 0.35)', borderColor: 'rgba(120,200,255,0.55)' },
  interestName: { flex: 1, fontSize: 16, color: colors.textPrimary },
  interestNameSelected: { fontWeight: '700' },

  saveBtn: {
    backgroundColor: PRIMARY,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 3,
  },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  pickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 28, 49, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  pickerCard: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  pickerInner: {
    alignSelf: 'stretch',
    backgroundColor: 'transparent',
  },
  pickerActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  pickerBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
    borderWidth: 1,
  },
  pickerBtnGhost: {
    backgroundColor: FIELD_BG,
    borderColor: FIELD_BORDER,
  },
  pickerBtnGhostText: { color: colors.textPrimary, fontWeight: '700', fontSize: 15 },
  pickerBtnPrimary: {
    backgroundColor: PRIMARY,
    borderColor: 'rgba(255,255,255,0.45)',
    shadowColor: PRIMARY,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 3,
  },
  pickerBtnPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 0.3 },
});
