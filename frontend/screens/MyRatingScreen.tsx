import React, { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import ScreenBackground from '../components/ScreenBackground';
import { StackGlassHeader } from '../components/StackGlassHeader';
import Icon, { Icons } from '../components/Icons';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

export default function MyRatingScreen() {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  return (
    <ScreenBackground>
      <View style={styles.shell}>
        <StackGlassHeader title="Мой рейтинг" />
        <View style={styles.bodyWrap}>
          <View style={[theme.glassCard, styles.card]}>
            <View style={styles.iconWrap}>
              <Icon type={Icons.Feather} name="award" color={theme.colors.accentDeep} size={40} />
            </View>
            <Text style={styles.text}>
              Здесь будет информация о вашем рейтинге и баллах. Раздел пока в разработке.
            </Text>
          </View>
        </View>
      </View>
    </ScreenBackground>
  );
}

function createStyles({ colors, radii, typography }: AppTheme) {
  return StyleSheet.create({
    shell: {
      flex: 1,
      minHeight: 0,
    },
    bodyWrap: {
      flex: 1,
      minHeight: 0,
      paddingHorizontal: 20,
      justifyContent: 'center',
    },
    card: {
      paddingVertical: 28,
      paddingHorizontal: 22,
      borderRadius: radii.card,
    },
    iconWrap: {
      width: 72,
      height: 72,
      borderRadius: 36,
      backgroundColor: colors.cardGlassStrong,
      borderWidth: 1,
      borderColor: colors.borderGlass,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      marginBottom: 16,
    },
    text: {
      ...typography.body,
      textAlign: 'center',
      lineHeight: 22,
    },
  });
}
