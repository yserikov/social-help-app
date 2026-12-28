import type { StyleProp, ViewStyle } from 'react-native';
import type { ThemeColors } from './palettes';
import { radii, shadows } from './constants';

export type ThemeTypography = {
  screenTitle: { fontSize: number; fontWeight: '800'; color: string };
  pageTitle: { fontSize: number; fontWeight: '800'; color: string };
  cardTitle: { fontSize: number; fontWeight: '700'; color: string };
  body: { fontSize: number; color: string };
  caption: { fontSize: number; color: string };
};

export type AppThemeTokens = {
  colors: ThemeColors;
  radii: typeof radii;
  shadows: typeof shadows;
  typography: ThemeTypography;
  glassCard: ViewStyle;
};

export function makeThemeTokens(colors: ThemeColors): AppThemeTokens {
  const typography: ThemeTypography = {
    screenTitle: { fontSize: 25, fontWeight: '800', color: colors.textPrimary },
    pageTitle: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
    cardTitle: { fontSize: 16, fontWeight: '700', color: colors.textPrimary },
    body: { fontSize: 15, color: colors.textSecondary },
    caption: { fontSize: 13, color: colors.textMuted },
  };

  const glassCard: StyleProp<ViewStyle> = {
    backgroundColor: colors.cardGlass,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.borderGlass,
    ...shadows.card,
  };

  return {
    colors,
    radii,
    shadows,
    typography,
    glassCard: glassCard as ViewStyle,
  };
}
