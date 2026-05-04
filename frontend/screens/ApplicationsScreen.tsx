import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, FlatList } from 'react-native';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type Tab = 'incoming' | 'outgoing';

export default function ApplicationsScreen() {
  const [tab, setTab] = useState<Tab>('incoming');
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  const incomingData = useMemo(
    () => [
      { id: '1', title: 'Входящая заявка #1 (заглушка)' },
      { id: '2', title: 'Входящая заявка #2 (заглушка)' },
    ],
    []
  );

  const outgoingData = useMemo(
    () => [
      { id: '1', title: 'Исходящая заявка #1 (заглушка)' },
      { id: '2', title: 'Исходящая заявка #2 (заглушка)' },
    ],
    []
  );

  const data = tab === 'incoming' ? incomingData : outgoingData;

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

        <View style={[theme.glassCard, styles.introCard]}>
          <Text style={styles.cardTitle}>
            {tab === 'incoming' ? 'Входящие заявки' : 'Исходящие заявки'}
          </Text>
          <Text style={styles.cardSub}>
            {tab === 'incoming'
              ? 'Пока что отображается заглушка входящих заявок.'
              : 'Пока что отображается заглушка исходящих заявок.'}
          </Text>
        </View>

        <FlatList
          style={styles.listFlex}
          data={data}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={[theme.glassCard, styles.item]}>
              <Text style={styles.itemText} numberOfLines={2}>
                {item.title}
              </Text>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {tab === 'incoming' ? 'Входящих заявок нет' : 'Исходящих заявок нет'}
            </Text>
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
    introCard: {
      padding: 16,
      marginBottom: 12,
      ...shadows.soft,
    },
    cardTitle: {
      ...typography.cardTitle,
      marginBottom: 6,
    },
    cardSub: {
      fontSize: 14,
      color: colors.textSecondary,
      lineHeight: 20,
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
    itemText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    empty: {
      textAlign: 'center',
      color: colors.textMuted,
      marginTop: 24,
      fontSize: 15,
    },
  });
}
