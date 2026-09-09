import type { ParkingRequest } from '@cargovibe/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDateTime, formatDuration } from '../format';
import { colors, spacing } from '../theme';
import { StatusBadge } from './StatusBadge';

interface Props {
  request: ParkingRequest;
  onPress: () => void;
}

/**
 * A row in the list. Shows only what an operator needs to triage: who, what
 * truck, when, for how long, and where it stands. Everything else waits for
 * the detail screen.
 */
export function RequestCard({ request, onPress }: Props) {
  const duration = formatDuration(request.requestedFrom, request.requestedUntil);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${request.driverName}, ${request.licensePlate}, ${request.status}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      <View style={styles.header}>
        <Text style={styles.driver} numberOfLines={1}>
          {request.driverName}
        </Text>
        <StatusBadge status={request.status} />
      </View>

      <Text style={styles.plate}>
        {request.licensePlate} · {request.truckType}
      </Text>

      <Text style={styles.window}>
        {formatDateTime(request.requestedFrom)} → {formatDateTime(request.requestedUntil)}
        {duration ? `  ·  ${duration}` : ''}
      </Text>

      {request.parkingSpotId ? (
        <Text style={styles.spot}>Spot {request.parkingSpotId}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  cardPressed: {
    opacity: 0.7,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  driver: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  plate: {
    color: colors.muted,
    fontSize: 14,
  },
  window: {
    color: colors.text,
    fontSize: 13,
  },
  spot: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
});
