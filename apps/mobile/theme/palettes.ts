export type ThemeColors = {
  background: string;
  blobBlue: string;
  blobPink: string;
  blobPeach: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textOnAccent: string;
  accent: string;
  accentDeep: string;
  danger: string;
  success: string;
  imagePlaceholder: string;
  divider: string;
  borderGlass: string;
  borderGlassSoft: string;
  cardGlass: string;
  cardGlassMid: string;
  cardGlassStrong: string;
  cardGlassSearch: string;
  overlayDark: string;
  sheet: string;
};

export type AppThemeId = 'pastel' | 'dark' | 'lavender' | 'warm';

export const THEME_PALETTES: Record<AppThemeId, ThemeColors> = {
  pastel: {
    background: '#eaf3ff',
    blobBlue: '#9cd3ff',
    blobPink: '#bcd9ff',
    blobPeach: '#cfeaff',
    textPrimary: '#0b3a5b',
    textSecondary: '#4f7c98',
    textMuted: '#8e8e93',
    textOnAccent: '#ffffff',
    accent: '#007bff',
    accentDeep: '#168bd6',
    danger: '#ff3b30',
    success: '#34c759',
    imagePlaceholder: '#e5e5ea',
    divider: 'rgba(255,255,255,0.55)',
    borderGlass: 'rgba(255,255,255,0.6)',
    borderGlassSoft: 'rgba(255,255,255,0.55)',
    cardGlass: 'rgba(255,255,255,0.12)',
    cardGlassMid: 'rgba(255,255,255,0.14)',
    cardGlassStrong: 'rgba(255,255,255,0.16)',
    cardGlassSearch: 'rgba(255,255,255,0.1)',
    overlayDark: 'rgba(0,0,0,0.45)',
    sheet: '#ffffff',
  },
  dark: {
    background: '#0d1117',
    blobBlue: '#1f3a5c',
    blobPink: '#2a2540',
    blobPeach: '#1e2d24',
    /** Почти белый основной текст — хорошо читается на #0d1117 */
    textPrimary: '#f0f6fc',
    /** Светло-серый вторичный — заметнее на тёмном фоне */
    textSecondary: '#b7c0c9',
    textMuted: '#9aa7b5',
    textOnAccent: '#ffffff',
    accent: '#58a6ff',
    accentDeep: '#79b8ff',
    danger: '#f85149',
    success: '#3fb950',
    imagePlaceholder: '#21262d',
    divider: 'rgba(255,255,255,0.12)',
    borderGlass: 'rgba(255,255,255,0.14)',
    borderGlassSoft: 'rgba(255,255,255,0.1)',
    cardGlass: 'rgba(255,255,255,0.06)',
    cardGlassMid: 'rgba(255,255,255,0.08)',
    cardGlassStrong: 'rgba(255,255,255,0.1)',
    cardGlassSearch: 'rgba(255,255,255,0.05)',
    overlayDark: 'rgba(0,0,0,0.65)',
    sheet: '#161b22',
  },
  lavender: {
    background: '#f3ecff',
    blobBlue: '#c4b5fd',
    blobPink: '#ddd6fe',
    blobPeach: '#e9d5ff',
    textPrimary: '#3b2f5c',
    textSecondary: '#6b5b95',
    textMuted: '#8e8599',
    textOnAccent: '#ffffff',
    accent: '#7c3aed',
    accentDeep: '#6d28d9',
    danger: '#dc2626',
    success: '#16a34a',
    imagePlaceholder: '#e9e0f5',
    divider: 'rgba(255,255,255,0.55)',
    borderGlass: 'rgba(255,255,255,0.65)',
    borderGlassSoft: 'rgba(255,255,255,0.5)',
    cardGlass: 'rgba(255,255,255,0.22)',
    cardGlassMid: 'rgba(255,255,255,0.26)',
    cardGlassStrong: 'rgba(255,255,255,0.3)',
    cardGlassSearch: 'rgba(255,255,255,0.16)',
    overlayDark: 'rgba(59,47,92,0.35)',
    sheet: '#faf8ff',
  },
  warm: {
    background: '#fff5eb',
    blobBlue: '#ffd6a8',
    blobPink: '#ffc9c9',
    blobPeach: '#ffe4c4',
    textPrimary: '#5c2e12',
    textSecondary: '#8b5a3c',
    textMuted: '#a67c52',
    textOnAccent: '#ffffff',
    accent: '#ea580c',
    accentDeep: '#c2410c',
    danger: '#dc2626',
    success: '#15803d',
    imagePlaceholder: '#fde8d4',
    divider: 'rgba(255,255,255,0.55)',
    borderGlass: 'rgba(255,255,255,0.65)',
    borderGlassSoft: 'rgba(255,255,255,0.5)',
    cardGlass: 'rgba(255,255,255,0.35)',
    cardGlassMid: 'rgba(255,255,255,0.42)',
    cardGlassStrong: 'rgba(255,255,255,0.5)',
    cardGlassSearch: 'rgba(255,255,255,0.28)',
    overlayDark: 'rgba(60,30,10,0.4)',
    sheet: '#fffaf5',
  },
};

export const THEME_OPTIONS: { id: AppThemeId; title: string; description: string }[] = [
  { id: 'pastel', title: 'Пастель', description: 'Голубой фон, как сейчас' },
  { id: 'dark', title: 'Тёмная', description: 'Для вечера и слабого света' },
  { id: 'lavender', title: 'Лаванда', description: 'Фиолетовые оттенки' },
  { id: 'warm', title: 'Тёплая', description: 'Персик и коралл' },
];
