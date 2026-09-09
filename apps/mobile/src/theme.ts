import type { ParkingStatus } from '@cargovibe/shared';

export const colors = {
  background: '#f4f5f7',
  surface: '#ffffff',
  border: '#e3e6ea',
  text: '#16191d',
  muted: '#6b7280',
  primary: '#1f5fbf',
  primaryText: '#ffffff',
  danger: '#b42318',
  disabled: '#c4c9d0',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

/**
 * One colour pair per status, so a request's state is readable at a glance in
 * the list without reading the label.
 */
export const statusColors: Record<ParkingStatus, { background: string; text: string }> = {
  pending: { background: '#fef3c7', text: '#92400e' },
  approved: { background: '#dbeafe', text: '#1e40af' },
  checked_in: { background: '#d1fae5', text: '#065f46' },
  checked_out: { background: '#e5e7eb', text: '#374151' },
  rejected: { background: '#fee2e2', text: '#991b1b' },
};

/** Underscored status values are not what an operator should read. */
export const statusLabels: Record<ParkingStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  checked_in: 'Checked in',
  checked_out: 'Checked out',
  rejected: 'Rejected',
};

/** Wording for the button that performs a transition, not the state it lands in. */
export const transitionLabels: Record<ParkingStatus, string> = {
  pending: 'Return to pending',
  approved: 'Approve',
  checked_in: 'Check in',
  checked_out: 'Check out',
  rejected: 'Reject',
};
