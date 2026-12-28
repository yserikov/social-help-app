import React, { useMemo } from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, ViewStyle } from 'react-native';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type Props = {
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
};

/** Единый стиль кнопки «Восстановить» на всех экранах. */
export default function RestoreEventButton({ onPress, disabled, loading, style }: Props) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  return (
    <TouchableOpacity
      style={[styles.btn, disabled && styles.btnDisabled, style]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
    >
      {loading ? (
        <ActivityIndicator color={theme.colors.textOnAccent} size="small" />
      ) : (
        <Text style={styles.text}>Восстановить</Text>
      )}
    </TouchableOpacity>
  );
}

function createStyles({ colors, radii }: AppTheme) {
  return StyleSheet.create({
    btn: {
      minHeight: 48,
      paddingVertical: 14,
      paddingHorizontal: 16,
      borderRadius: radii.buttonLarge ?? 14,
      backgroundColor: colors.accentDeep,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'stretch',
    },
    btnDisabled: { opacity: 0.55 },
    text: {
      color: colors.textOnAccent,
      fontSize: 16,
      fontWeight: '700',
      textAlign: 'center',
    },
  });
}
