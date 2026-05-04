import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';
import { THEME_OPTIONS, THEME_PALETTES } from '../theme/palettes';

export default function SettingsScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <StackGlassHeader title="Настройки" />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>Оформление</Text>
          <Text style={styles.sectionHint}>Выберите тему интерфейса</Text>
          {THEME_OPTIONS.map((opt) => {
            const active = theme.themeId === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.themeCard, active && styles.themeCardActive]}
                onPress={() => theme.setThemeId(opt.id)}
                activeOpacity={0.85}
              >
                <View style={styles.themeRow}>
                  <View
                    style={[
                      styles.themeSwatch,
                      { backgroundColor: THEME_PALETTES[opt.id].background },
                    ]}
                  />
                  <View style={styles.themeTextCol}>
                    <Text style={styles.themeTitle}>{opt.title}</Text>
                    <Text style={styles.themeDesc}>{opt.description}</Text>
                  </View>
                  {active ? (
                    <Text style={[styles.check, { color: theme.colors.accent }]}>✓</Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    </ScreenBackground>
  );
}

function createStyles({ colors, glassCard, shadows }: AppTheme) {
  return StyleSheet.create({
    shell: {
      flex: 1,
      minHeight: 0,
    },
    scroll: {
      paddingHorizontal: 16,
      paddingBottom: 120,
      paddingTop: 8,
    },
    sectionTitle: {
      fontSize: 20,
      fontWeight: '800',
      color: colors.textPrimary,
      marginBottom: 6,
    },
    sectionHint: {
      fontSize: 14,
      color: colors.textSecondary,
      marginBottom: 16,
    },
    themeCard: {
      ...glassCard,
      padding: 14,
      marginBottom: 12,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    themeCardActive: {
      borderColor: colors.accent,
      ...shadows.soft,
    },
    themeRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    themeSwatch: {
      width: 44,
      height: 44,
      borderRadius: 12,
      marginRight: 14,
      borderWidth: 1,
      borderColor: colors.borderGlass,
    },
    themeTextCol: {
      flex: 1,
      minWidth: 0,
    },
    themeTitle: {
      fontSize: 17,
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: 4,
    },
    themeDesc: {
      fontSize: 13,
      color: colors.textSecondary,
      lineHeight: 18,
    },
    check: {
      fontSize: 22,
      fontWeight: '800',
      marginLeft: 8,
    },
  });
}
