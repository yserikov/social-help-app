import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { API_URL } from '../api/api';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type GeocodeSuggestion = {
  label: string;
  lat: string;
  lon: string;
};

type Props = {
  initialLabel?: string;
  onSelect: (coords: string, label: string) => void;
};

export default function AddressAutocomplete({ initialLabel = '', onSelect }: Props) {
  const theme = useAppTheme();
  const styles = React.useMemo(() => createStyles(theme), [theme.themeId]);

  const [query, setQuery] = useState(initialLabel);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setQuery(initialLabel);
  }, [initialLabel]);

  const fetchSuggestions = useCallback((text: string) => {
    setQuery(text);
    setError(null);

    const q = text.trim().replace(/[,\s]+$/, '');
    if (timerRef.current) clearTimeout(timerRef.current);

    if (q.length < 3) {
      abortRef.current?.abort();
      setSuggestions([]);
      setLoading(false);
      return;
    }

    timerRef.current = setTimeout(async () => {
      const myReqId = ++reqIdRef.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      try {
        const base = API_URL.replace(/\/+$/, '');
        const url = `${base}/geocode/search?q=${encodeURIComponent(q)}`;
        const res = await fetch(url, { signal: controller.signal });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error(`geocode ${res.status}`);
        }
        const json = await res.json();
        const results: GeocodeSuggestion[] = Array.isArray(json?.results) ? json.results : [];
        if (myReqId !== reqIdRef.current) return;
        setSuggestions(results);
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        if (myReqId === reqIdRef.current) {
          setError('Не удалось загрузить подсказки');
          setSuggestions([]);
        }
      } finally {
        if (myReqId === reqIdRef.current) setLoading(false);
      }
    }, 350);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Адрес события"
        placeholderTextColor={theme.colors.textMuted}
        value={query}
        onChangeText={fetchSuggestions}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {loading ? <ActivityIndicator style={styles.loader} size="small" color={theme.colors.accent} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          {suggestions.map((it, idx) => (
            <TouchableOpacity
              key={`${it.lat}_${it.lon}_${idx}`}
              style={styles.suggestionItem}
              onPress={() => {
                onSelect(`${it.lat},${it.lon}`, it.label);
                setQuery(it.label);
                setSuggestions([]);
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.suggestionText} numberOfLines={2}>
                {it.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function createStyles({ colors }: AppTheme) {
  return StyleSheet.create({
    container: { marginBottom: 8 },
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
    loader: { marginTop: 6 },
    error: { marginTop: 6, fontSize: 12, color: colors.danger },
    suggestions: {
      marginTop: 6,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.borderGlass,
      overflow: 'hidden',
      backgroundColor: colors.cardGlass,
    },
    suggestionItem: {
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.borderGlassSoft,
    },
    suggestionText: { fontSize: 14, color: colors.textPrimary },
  });
}
