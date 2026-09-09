import { PARKING_STATUSES, type ParkingStatus } from '@cargovibe/shared';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { RequestCard } from '../src/components/RequestCard';
import { ScreenMessage } from '../src/components/ScreenMessage';
import { useParkingRequests } from '../src/hooks/useParkingRequests';
import { colors, spacing, statusLabels } from '../src/theme';

type Filter = ParkingStatus | 'all';

const FILTERS: Filter[] = ['all', ...PARKING_STATUSES];

export default function RequestListScreen() {
  const router = useRouter();
  const { requests, state, error, isRefreshing, refresh, retry } = useParkingRequests();
  const [filter, setFilter] = useState<Filter>('all');

  // Coming back from the detail screen should not show a stale status.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const visible = useMemo(
    () => (filter === 'all' ? requests : requests.filter((r) => r.status === filter)),
    [requests, filter],
  );

  const countFor = useCallback(
    (value: Filter) =>
      value === 'all' ? requests.length : requests.filter((r) => r.status === value).length,
    [requests],
  );

  if (state === 'loading') {
    return (
      <>
        <Stack.Screen options={{ title: 'Parking requests' }} />
        <ScreenMessage title="Loading parking requests" isBusy />
      </>
    );
  }

  if (state === 'error') {
    return (
      <>
        <Stack.Screen options={{ title: 'Parking requests' }} />
        <ScreenMessage
          title="Could not load parking requests"
          detail={error ?? undefined}
          actionLabel="Try again"
          onAction={retry}
        />
      </>
    );
  }

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Parking requests' }} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filters}
      >
        {FILTERS.map((value) => {
          const isActive = filter === value;

          return (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={[styles.chip, isActive && styles.chipActive]}
            >
              <Text style={[styles.chipLabel, isActive && styles.chipLabelActive]}>
                {value === 'all' ? 'All' : statusLabels[value]} ({countFor(value)})
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={
          visible.length === 0 ? styles.emptyContent : styles.listContent
        }
        renderItem={({ item }) => (
          <RequestCard
            request={item}
            onPress={() => router.push(`/request/${item.id}`)}
          />
        )}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={refresh} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <ScreenMessage
            title={filter === 'all' ? 'No parking requests yet' : 'Nothing with this status'}
            detail={
              filter === 'all'
                ? 'Requests created through the API will appear here.'
                : 'Try a different filter, or pull down to refresh.'
            }
            actionLabel={filter === 'all' ? undefined : 'Show all'}
            onAction={filter === 'all' ? undefined : () => setFilter('all')}
          />
        }
        ListFooterComponent={
          error && visible.length > 0 ? (
            // A failed refresh keeps the list on screen and says so quietly.
            <Text style={styles.staleWarning}>{error}</Text>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.background,
    flex: 1,
  },
  // A horizontal ScrollView stretches to fill a flex column unless told not to,
  // which would leave the list no room.
  filterBar: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filters: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  chip: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipLabel: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },
  chipLabelActive: {
    color: colors.primaryText,
  },
  listContent: {
    gap: spacing.md,
    padding: spacing.lg,
    paddingTop: 0,
  },
  emptyContent: {
    flexGrow: 1,
  },
  staleWarning: {
    color: colors.danger,
    fontSize: 13,
    paddingVertical: spacing.md,
    textAlign: 'center',
  },
});
