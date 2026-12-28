import React, { useMemo } from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { useAppTheme } from '../theme/AppThemeContext';

type Props = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

export default function ScreenBackground({ children, style }: Props) {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  return (
    <View style={[styles.root, style]}>
      <View pointerEvents="none" style={[styles.blob, styles.blobBlue]} />
      <View pointerEvents="none" style={[styles.blob, styles.blobPink]} />
      <View pointerEvents="none" style={[styles.blob, styles.blobPeach]} />
      {children}
    </View>
  );
}

function createStyles(colors: { background: string; blobBlue: string; blobPink: string; blobPeach: string }) {
  return StyleSheet.create({
    root: {
      flex: 1,
      minHeight: 0,
      backgroundColor: colors.background,
      overflow: 'hidden',
    },
    blob: {
      position: 'absolute',
      borderRadius: 999,
      opacity: 0.55,
    },
    blobBlue: {
      width: 320,
      height: 320,
      top: -120,
      left: -100,
      backgroundColor: colors.blobBlue,
    },
    blobPink: {
      width: 360,
      height: 360,
      right: -110,
      bottom: -120,
      backgroundColor: colors.blobPink,
    },
    blobPeach: {
      width: 220,
      height: 220,
      left: -80,
      bottom: 120,
      backgroundColor: colors.blobPeach,
      opacity: 0.5,
    },
  });
}
