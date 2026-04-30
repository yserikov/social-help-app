import React from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewProps, ViewStyle } from 'react-native';

type GlassVariant = 'frosted' | 'translucent';

type LiquidGlassProps = {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: number;
  borderRadius?: number;
  variant?: GlassVariant;
} & ViewProps;

const webBlur = (intensity: number): ViewStyle =>
  Platform.OS === 'web'
    ? ({
        backdropFilter: `blur(${Math.round(intensity * 1.45)}px) saturate(175%) brightness(0.98)`,
        WebkitBackdropFilter: `blur(${Math.round(intensity * 1.45)}px) saturate(175%) brightness(0.98)`,
      } as ViewStyle)
    : {};

const baseByVariant: Record<GlassVariant, ViewStyle> = {
  frosted: {
    backgroundColor: 'rgba(255,255,255,0.24)',
    borderColor: 'rgba(255,255,255,0.7)',
    shadowOpacity: 0.16,
  },
  translucent: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.62)',
    shadowOpacity: 0.12,
  },
};

export const liquidGlassWebBlur = webBlur;

export default function LiquidGlass({
  children,
  style,
  intensity = 28,
  borderRadius = 20,
  variant = 'frosted',
  ...viewProps
}: LiquidGlassProps) {
  return (
    <View
      renderToHardwareTextureAndroid
      {...viewProps}
      style={[
        styles.base,
        baseByVariant[variant],
        { borderRadius },
        webBlur(intensity),
        style,
      ]}
    >
      <View style={styles.topShine} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#1f5d88',
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 20,
    elevation: 3,
  },
  topShine: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: 0,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.88)',
    opacity: 0.72,
  },
});
