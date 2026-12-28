import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { THEME_PALETTES, type AppThemeId } from './palettes';
import { makeThemeTokens, type AppThemeTokens } from './makeThemeTokens';

const STORAGE_KEY = '@app_theme_id';

export type AppTheme = AppThemeTokens & {
  themeId: AppThemeId;
  setThemeId: (id: AppThemeId) => void;
};

const ThemeContext = createContext<AppTheme | null>(null);

export function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<AppThemeId>('pastel');

  useEffect(() => {
    void AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw && raw in THEME_PALETTES) setThemeIdState(raw as AppThemeId);
    });
  }, []);

  const setThemeId = useCallback((id: AppThemeId) => {
    setThemeIdState(id);
    void AsyncStorage.setItem(STORAGE_KEY, id);
  }, []);

  const tokens = useMemo(() => makeThemeTokens(THEME_PALETTES[themeId]), [themeId]);

  const value = useMemo(
    (): AppTheme => ({
      themeId,
      setThemeId,
      ...tokens,
    }),
    [themeId, setThemeId, tokens]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): AppTheme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useAppTheme must be used within AppThemeProvider');
  return ctx;
}
