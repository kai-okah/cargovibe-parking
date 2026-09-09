import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '../theme';

interface Props {
  title: string;
  detail?: string;
  isBusy?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * The loading, empty and error states share one component, so all three look
 * like the same application rather than three different screens.
 */
export function ScreenMessage({ title, detail, isBusy, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      {isBusy ? <ActivityIndicator size="large" color={colors.primary} /> : null}

      <Text style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <Text style={styles.actionLabel}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  detail: {
    color: colors.muted,
    fontSize: 14,
    maxWidth: 420,
    textAlign: 'center',
  },
  action: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  actionPressed: {
    opacity: 0.75,
  },
  actionLabel: {
    color: colors.primaryText,
    fontWeight: '600',
  },
});
