import React, { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon, { Icons } from './Icons';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

type Props = {
  title: string;
  /** Доп. кнопки справа (например фильтр) */
  right?: React.ReactNode;
};

/**
 * Шапка как на экране «Уведомления»: стекло-кнопка «назад» + заголовок на фоне ScreenBackground.
 */
export function StackGlassHeader({ title, right }: Props) {
  const navigation = useNavigation();
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerIconButton}
          activeOpacity={0.7}
        >
          <Icon type={Icons.Feather} name="chevron-left" color={theme.colors.textPrimary} size={22} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={2}>
          {title}
        </Text>
      </View>
      <View style={[styles.headerActions, !right && styles.headerActionsSpacer]}>{right ?? null}</View>
    </View>
  );
}

function createStyles({ colors, shadows, typography }: AppTheme) {
  return StyleSheet.create({
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 6,
    },
    headerLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      minWidth: 0,
      marginRight: 8,
    },
    headerIconButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.cardGlassStrong,
      borderWidth: 1,
      borderColor: colors.borderGlassSoft,
      marginRight: 8,
      ...shadows.headerIcon,
    },
    headerTitle: {
      ...typography.screenTitle,
      flexShrink: 1,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    headerActionsSpacer: {
      minWidth: 8,
    },
  });
}
