import React, { useMemo } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  ActivityIndicator,
} from 'react-native';
import { useAppTheme, type AppTheme } from '../theme/AppThemeContext';

export type AppDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  /** confirm = две кнопки; alert = одна */
  mode?: 'confirm' | 'alert';
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function AppDialog({
  visible,
  title,
  message,
  mode = 'confirm',
  confirmLabel = 'OK',
  cancelLabel = 'Отмена',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: AppDialogProps) {
  const theme = useAppTheme();
  const styles = useMemo(() => createStyles(theme), [theme.themeId]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={loading ? undefined : onCancel}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            {mode === 'confirm' ? (
              <TouchableOpacity
                style={[styles.btn, styles.btnCancel]}
                onPress={onCancel}
                disabled={loading}
                activeOpacity={0.85}
              >
                <Text style={styles.btnCancelText}>{cancelLabel}</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[
                styles.btn,
                mode === 'confirm' ? styles.btnConfirmFlex : styles.btnConfirmFull,
                destructive ? styles.btnDestructive : styles.btnPrimary,
                !destructive && confirmLabel === 'Восстановить' ? styles.btnRestore : null,
                loading && { opacity: 0.7 },
              ]}
              onPress={onConfirm}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={theme.colors.textOnAccent} size="small" />
              ) : (
                <Text style={styles.btnConfirmText}>{confirmLabel}</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function createStyles({ colors, glassCard }: AppTheme) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.45)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      ...glassCard,
      padding: 20,
      borderRadius: 20,
    },
    title: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.textPrimary,
      marginBottom: 10,
    },
    message: {
      fontSize: 15,
      lineHeight: 22,
      color: colors.textSecondary,
      marginBottom: 20,
    },
    actions: {
      flexDirection: 'row',
      gap: 10,
    },
    btn: {
      minHeight: 48,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      paddingVertical: 14,
    },
    btnCancel: {
      flex: 1,
      backgroundColor: colors.cardGlassMid,
      borderWidth: 1,
      borderColor: colors.borderGlass,
    },
    btnCancelText: {
      fontSize: 15,
      fontWeight: '600',
      color: colors.textPrimary,
    },
    btnConfirmFlex: { flex: 1 },
    btnConfirmFull: { flex: 1 },
    btnPrimary: {
      backgroundColor: colors.accentDeep,
    },
    btnDestructive: {
      backgroundColor: colors.danger,
    },
    btnRestore: {
      backgroundColor: colors.accentDeep,
    },
    btnConfirmText: {
      fontSize: 15,
      fontWeight: '700',
      color: colors.textOnAccent,
    },
  });
}
