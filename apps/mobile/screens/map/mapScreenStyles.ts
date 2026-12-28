import { StyleSheet } from 'react-native';
import type { AppTheme } from '../../theme/AppThemeContext';

export function createMapScreenStyles({ colors }: AppTheme) {
  return StyleSheet.create({
    pageShell: {
      flex: 1,
      minHeight: 0,
    },
    mapWrap: {
      flex: 1,
      minHeight: 0,
    },
    fill: {
      flex: 1,
      minHeight: 0,
    },
    centered: {
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    errorText: {
      color: colors.textSecondary,
      textAlign: 'center',
      fontSize: 15,
    },
    map: {
      flex: 1,
    },
    expoHint: {
      marginHorizontal: 16,
      marginBottom: 6,
      fontSize: 12,
      color: colors.textMuted,
      textAlign: 'center',
    },
  });
}
