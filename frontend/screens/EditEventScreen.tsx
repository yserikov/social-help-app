import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';

import type { RootStackParamList } from '../App';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import AddressAutocomplete from '../components/AddressAutocomplete';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { updateEvent } from '../api/api';

type RouteT = RouteProp<RootStackParamList, 'EditEvent'>;

type EventItem = {
  id: number;
  name: string;
  description?: string;
  date_time: string;
  img_link?: string | null;
  coordinates?: string;
  address?: string;
  max_participants?: number | null;
  is_allowed_payment?: boolean;
  interest_ids?: number[];
};

export default function EditEventScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteT>();
  const item = route.params?.item as EventItem | undefined;
  const theme = useAppTheme();
  const { colors } = theme;
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  const initialDate = useMemo(
    () => (item?.date_time ? new Date(item.date_time) : new Date()),
    [item?.date_time],
  );

  const [name, setName] = useState(item?.name ?? '');
  const [description, setDescription] = useState(item?.description ?? '');
  const [dateInput, setDateInput] = useState(
    initialDate.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }),
  );
  const [timeInput, setTimeInput] = useState(
    initialDate.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
  );
  const [coords, setCoords] = useState(item?.coordinates ?? '');
  const [addressLabel, setAddressLabel] = useState(item?.address ?? '');
  const [maxParticipants, setMaxParticipants] = useState(
    item?.max_participants != null ? String(item.max_participants) : '',
  );
  const [submitting, setSubmitting] = useState(false);

  if (!item?.id) {
    return (
      <ScreenBackground>
        <View style={styles.shell}>
          <StackGlassHeader title="Редактировать событие" />
          <View style={[theme.glassCard, styles.card]}>
            <Text style={[styles.hint, { color: colors.textPrimary }]}>Данные события не переданы</Text>
            <TouchableOpacity style={styles.saveBtn} onPress={() => navigation.goBack()}>
              <Text style={styles.saveBtnText}>Назад</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScreenBackground>
    );
  }

  const parseDateTime = (): Date | null => {
    const dm = dateInput.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    const tm = timeInput.trim().match(/^(\d{2}):(\d{2})$/);
    if (!dm || !tm) return null;
    const d = new Date(Number(dm[3]), Number(dm[2]) - 1, Number(dm[1]), Number(tm[1]), Number(tm[2]), 0, 0);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const handleSave = async () => {
    if (!name.trim() || !description.trim()) {
      Alert.alert('Ошибка', 'Введите название и описание');
      return;
    }
    const dt = parseDateTime();
    if (!dt) {
      Alert.alert('Ошибка', 'Дата: ДД.ММ.ГГГГ, время: ЧЧ:ММ');
      return;
    }
    if (!coords.trim()) {
      Alert.alert('Ошибка', 'Выберите адрес из подсказок');
      return;
    }

    const maxP = maxParticipants.trim() ? Number(maxParticipants.trim()) : null;
    if (maxParticipants.trim() && (Number.isNaN(maxP) || maxP! <= 0)) {
      Alert.alert('Ошибка', 'Макс. участников — число больше 0');
      return;
    }

    const payload = {
      name: name.trim(),
      description: description.trim(),
      date_time: dt.toISOString(),
      img_link: item.img_link ?? null,
      is_allowed_payment: item.is_allowed_payment ?? false,
      coordinates: coords.trim(),
      address: addressLabel.trim() || null,
      max_participants: maxP,
      interest_ids: item.interest_ids ?? [],
    };

    try {
      setSubmitting(true);
      await updateEvent(item.id, payload);
      Alert.alert('Сохранено', 'Событие обновлено', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      Alert.alert('Ошибка', typeof detail === 'string' ? detail : 'Не удалось сохранить');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.shell}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <StackGlassHeader title="Редактировать событие" />
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={[theme.glassCard, styles.card]}>
            <Text style={styles.label}>Название</Text>
            <TextInput style={styles.input} value={name} onChangeText={setName} />

            <Text style={styles.label}>Описание</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.label}>Дата (ДД.ММ.ГГГГ)</Text>
            <TextInput style={styles.input} value={dateInput} onChangeText={setDateInput} />

            <Text style={styles.label}>Время (ЧЧ:ММ)</Text>
            <TextInput style={styles.input} value={timeInput} onChangeText={setTimeInput} />

            <Text style={styles.label}>Адрес</Text>
            <Text style={styles.hint}>Выберите адрес из списка подсказок</Text>
            <AddressAutocomplete
              initialLabel={addressLabel}
              onSelect={(c, label) => {
                setCoords(c);
                setAddressLabel(label);
              }}
            />

            <Text style={styles.label}>Макс. участников</Text>
            <TextInput
              style={styles.input}
              value={maxParticipants}
              onChangeText={setMaxParticipants}
              keyboardType="number-pad"
            />

            <TouchableOpacity
              style={[styles.saveBtn, submitting && styles.saveBtnDisabled]}
              onPress={handleSave}
              disabled={submitting}
              activeOpacity={0.85}
            >
              {submitting ? (
                <ActivityIndicator color={theme.colors.textOnAccent} />
              ) : (
                <Text style={styles.saveBtnText}>Сохранить</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

function createStyles({ colors, radii }: AppTheme) {
  return StyleSheet.create({
    shell: { flex: 1, minHeight: 0 },
    scroll: { paddingHorizontal: 14, paddingBottom: 120 },
    card: { padding: 16, marginTop: 8 },
    label: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.textMuted,
      marginBottom: 6,
      marginTop: 10,
    },
    hint: { fontSize: 12, color: colors.textSecondary, marginBottom: 6 },
    input: {
      borderWidth: 1,
      borderColor: colors.borderGlass,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      color: colors.textPrimary,
      backgroundColor: colors.cardGlass,
    },
    multiline: { minHeight: 100, textAlignVertical: 'top' },
    saveBtn: {
      marginTop: 20,
      backgroundColor: colors.accentDeep,
      paddingVertical: 14,
      borderRadius: radii.buttonLarge,
      alignItems: 'center',
    },
    saveBtnDisabled: { opacity: 0.6 },
    saveBtnText: { color: colors.textOnAccent, fontWeight: '700', fontSize: 16 },
  });
}
