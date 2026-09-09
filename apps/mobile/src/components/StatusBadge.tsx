import type { ParkingStatus } from '@cargovibe/shared';
import { StyleSheet, Text, View } from 'react-native';

import { spacing, statusColors, statusLabels } from '../theme';

interface Props {
  status: ParkingStatus;
  size?: 'small' | 'large';
}

export function StatusBadge({ status, size = 'small' }: Props) {
  const palette = statusColors[status];

  return (
    <View
      style={[
        styles.badge,
        size === 'large' && styles.badgeLarge,
        { backgroundColor: palette.background },
      ]}
    >
      <Text
        style={[styles.label, size === 'large' && styles.labelLarge, { color: palette.text }]}
      >
        {statusLabels[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeLarge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  labelLarge: {
    fontSize: 15,
  },
});
