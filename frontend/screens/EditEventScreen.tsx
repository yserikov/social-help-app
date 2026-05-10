import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';

import type { RootStackParamList } from '../App';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme } from '../theme/AppThemeContext';

type RouteT = RouteProp<RootStackParamList, 'EditEvent'>;

/**
 * Заглушка: маршрут зарегистрирован в App.tsx; полная форма редактирования можно перенести с CreateEventScreen.
 */
export default function EditEventScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteT>();
  const theme = useAppTheme();
  const item = route.params?.item as { id?: number; name?: string } | undefined;

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <StackGlassHeader title="Редактировать событие" />
        <View style={[theme.glassCard, styles.card]}>
          <Text style={[styles.title, { color: theme.colors.textPrimary }]}>
            {item?.name ?? 'Событие'}
          </Text>
          <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
            Экран редактирования будет здесь (id: {item?.id ?? '—'}).
          </Text>
          <TouchableOpacity
            style={[styles.btn, { borderColor: theme.colors.borderGlass }]}
            onPress={() => navigation.goBack()}
            activeOpacity={0.85}
          >
            <Text style={[styles.btnText, { color: theme.colors.accentDeep }]}>Назад</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1, minHeight: 0 },
  card: { marginHorizontal: 14, marginTop: 14, padding: 16 },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  hint: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  btn: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
  },
  btnText: { fontWeight: '700', fontSize: 15 },
});
