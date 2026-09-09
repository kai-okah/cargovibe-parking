import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { colors, spacing } from '../theme';

interface Props {
  visible: boolean;
  title: string;
  message?: string;
  /** When set, the modal collects a value and will not confirm while it is blank. */
  inputLabel?: string;
  inputPlaceholder?: string;
  confirmLabel: string;
  /** Colours the confirm button as a warning, for transitions that cannot be undone. */
  isDestructive?: boolean;
  isBusy?: boolean;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

/**
 * One dialog covering both reasons a transition pauses for the operator:
 * a value is needed (the spot assigned at approval), or the transition is
 * final and deserves a second look.
 *
 * Built on React Native's Modal rather than Alert, because Alert is not
 * implemented on web and the app has to work there too.
 */
export function ActionModal({
  visible,
  title,
  message,
  inputLabel,
  inputPlaceholder,
  confirmLabel,
  isDestructive,
  isBusy,
  onConfirm,
  onCancel,
}: Props) {
  const [value, setValue] = useState('');

  // Clear the previous answer whenever the dialog opens again.
  useEffect(() => {
    if (visible) {
      setValue('');
    }
  }, [visible]);

  const needsValue = inputLabel !== undefined;
  const canConfirm = !isBusy && (!needsValue || value.trim().length > 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
      accessibilityViewIsModal
    >
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          {needsValue ? (
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>{inputLabel}</Text>
              <TextInput
                value={value}
                onChangeText={setValue}
                placeholder={inputPlaceholder}
                placeholderTextColor={colors.disabled}
                autoCapitalize="characters"
                autoCorrect={false}
                style={styles.input}
                accessibilityLabel={inputLabel}
              />
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onCancel}
              disabled={isBusy}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelLabel}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={() => onConfirm(value.trim())}
              disabled={!canConfirm}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.button,
                isDestructive ? styles.confirmDestructive : styles.confirm,
                !canConfirm && styles.buttonDisabled,
                pressed && styles.pressed,
              ]}
            >
              {isBusy ? (
                <ActivityIndicator color={colors.primaryText} />
              ) : (
                <Text style={styles.confirmLabel}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    gap: spacing.md,
    maxWidth: 420,
    padding: spacing.xl,
    width: '100%',
  },
  title: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  message: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
  },
  field: {
    gap: spacing.xs,
  },
  fieldLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: colors.text,
    fontSize: 15,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'flex-end',
  },
  button: {
    borderRadius: 8,
    minWidth: 96,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  cancel: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
  },
  cancelLabel: {
    color: colors.text,
    fontWeight: '600',
    textAlign: 'center',
  },
  confirm: {
    backgroundColor: colors.primary,
  },
  confirmDestructive: {
    backgroundColor: colors.danger,
  },
  confirmLabel: {
    color: colors.primaryText,
    fontWeight: '600',
    textAlign: 'center',
  },
  buttonDisabled: {
    backgroundColor: colors.disabled,
  },
  pressed: {
    opacity: 0.75,
  },
});
