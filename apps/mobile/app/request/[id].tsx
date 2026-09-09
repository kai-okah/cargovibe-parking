import {
  allowedTransitionsFrom,
  isFinalStatus,
  type ParkingRequest,
  type ParkingStatus,
} from '@cargovibe/shared';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ActionModal } from '../../src/components/ActionModal';
import { ScreenMessage } from '../../src/components/ScreenMessage';
import { StatusBadge } from '../../src/components/StatusBadge';
import { formatDateTime, formatDuration } from '../../src/format';
import { useParkingRequest } from '../../src/hooks/useParkingRequest';
import { colors, spacing, statusLabels, transitionLabels } from '../../src/theme';

interface Feedback {
  ok: boolean;
  message: string;
}

/** A transition pauses for the operator when it needs a spot, or cannot be undone. */
function needsConfirmation(target: ParkingStatus): boolean {
  return target === 'approved' || isFinalStatus(target);
}

export default function RequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request, state, error, isUpdating, changeStatus, retry } = useParkingRequest(id);

  const [pendingTarget, setPendingTarget] = useState<ParkingStatus | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function apply(target: ParkingStatus, parkingSpotId?: string) {
    setFeedback(null);
    const result = await changeStatus(target, parkingSpotId);
    setPendingTarget(null);
    setFeedback(result);
  }

  function onActionPressed(target: ParkingStatus) {
    setFeedback(null);

    if (needsConfirmation(target)) {
      setPendingTarget(target);
      return;
    }

    void apply(target);
  }

  if (state === 'loading') {
    return (
      <>
        <Stack.Screen options={{ title: 'Request' }} />
        <ScreenMessage title="Loading request" isBusy />
      </>
    );
  }

  if (state === 'error' || !request) {
    return (
      <>
        <Stack.Screen options={{ title: 'Request' }} />
        <ScreenMessage
          title="Could not load this request"
          detail={error ?? undefined}
          actionLabel="Try again"
          onAction={retry}
        />
      </>
    );
  }

  // The same function the API enforces with, so the screen can never offer an
  // action the API would reject.
  const actions = allowedTransitionsFrom(request.status);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: request.driverName }} />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Current status</Text>
          <StatusBadge status={request.status} size="large" />
          {isFinalStatus(request.status) ? (
            <Text style={styles.finalNote}>
              This request is finished. Its status can no longer change.
            </Text>
          ) : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Request</Text>
          <Field label="Driver" value={request.driverName} />
          <Field label="Licence plate" value={request.licensePlate} />
          <Field label="Truck type" value={request.truckType} />
          <Field label="From" value={formatDateTime(request.requestedFrom)} />
          <Field label="Until" value={formatDateTime(request.requestedUntil)} />
          <Field
            label="Duration"
            value={formatDuration(request.requestedFrom, request.requestedUntil) || '-'}
          />
          <Field label="Parking spot" value={request.parkingSpotId ?? 'Not assigned'} />
          <Field label="Status" value={statusLabels[request.status]} />
          <Field label="Id" value={request.id} />
        </View>

        {feedback ? (
          <View style={[styles.feedback, feedback.ok ? styles.feedbackOk : styles.feedbackBad]}>
            <Text style={feedback.ok ? styles.feedbackOkText : styles.feedbackBadText}>
              {feedback.message}
            </Text>
          </View>
        ) : null}

        {actions.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Available actions</Text>
            {actions.map((target) => (
              <Pressable
                key={target}
                onPress={() => onActionPressed(target)}
                disabled={isUpdating}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.action,
                  isFinalStatus(target) && styles.actionFinal,
                  isUpdating && styles.actionDisabled,
                  pressed && styles.actionPressed,
                ]}
              >
                <Text style={styles.actionLabel}>{transitionLabels[target]}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      <ActionModal
        visible={pendingTarget !== null}
        title={pendingTarget ? transitionLabels[pendingTarget] : ''}
        message={pendingTarget ? confirmationMessage(pendingTarget, request) : undefined}
        inputLabel={pendingTarget === 'approved' ? 'Parking spot' : undefined}
        inputPlaceholder="A-12"
        confirmLabel={pendingTarget ? transitionLabels[pendingTarget] : ''}
        isDestructive={pendingTarget ? isFinalStatus(pendingTarget) : false}
        isBusy={isUpdating}
        onConfirm={(value) => {
          if (pendingTarget) {
            void apply(pendingTarget, value || undefined);
          }
        }}
        onCancel={() => setPendingTarget(null)}
      />
    </View>
  );
}

function confirmationMessage(target: ParkingStatus, request: ParkingRequest): string {
  if (target === 'approved') {
    return `Assign a spot to ${request.driverName} (${request.licensePlate}). The API requires one before a request can be approved.`;
  }

  return `${statusLabels[target]} is final: once set, this request's status can never change again.`;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue} selectable>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
    flex: 1,
  },
  content: {
    gap: spacing.md,
    maxWidth: 640,
    padding: spacing.lg,
    width: '100%',
  },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: spacing.sm,
    padding: spacing.lg,
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  finalNote: {
    color: colors.muted,
    fontSize: 13,
  },
  field: {
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: spacing.md,
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  fieldLabel: {
    color: colors.muted,
    fontSize: 14,
  },
  fieldValue: {
    color: colors.text,
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'right',
  },
  action: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: spacing.md,
  },
  actionFinal: {
    backgroundColor: colors.danger,
  },
  actionDisabled: {
    backgroundColor: colors.disabled,
  },
  actionPressed: {
    opacity: 0.75,
  },
  actionLabel: {
    color: colors.primaryText,
    fontWeight: '600',
    textAlign: 'center',
  },
  feedback: {
    borderRadius: 10,
    padding: spacing.md,
  },
  feedbackOk: {
    backgroundColor: '#d1fae5',
  },
  feedbackBad: {
    backgroundColor: '#fee2e2',
  },
  feedbackOkText: {
    color: '#065f46',
    fontWeight: '600',
  },
  feedbackBadText: {
    color: '#991b1b',
    fontWeight: '600',
  },
});
