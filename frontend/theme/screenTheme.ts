/**
 * Токены темы приходят из {@link useAppTheme} (провайдер в App).
 * Статические радиусы и тени — здесь для обратной совместимости импорта.
 */
export { radii, shadows } from './constants';
export { useAppTheme, AppThemeProvider } from './AppThemeContext';
export type { AppThemeId, ThemeColors } from './palettes';
export { THEME_OPTIONS, THEME_PALETTES } from './palettes';
