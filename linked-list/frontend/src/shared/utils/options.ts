import type { SelectOption } from '@/components/common/select_field';

export const SEX_OPTIONS: SelectOption[] = [{ value: 'male', label: 'Male' }, { value: 'female', label: 'Female' }];
export const HAND_OPTIONS: SelectOption[] = [{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }, { value: 'both', label: 'Both' }];
export const BLOOD_OPTIONS: SelectOption[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((value) => ({ value, label: value }));
export const DIVISION_OPTIONS: SelectOption[] = [{ value: 'mixed', label: 'Mixed' }, { value: 'men', label: 'Men' }, { value: 'women', label: 'Women' }];
export const ROSTER_STATUS_OPTIONS: SelectOption[] = [
  { value: 'active', label: 'Active' },
  { value: 'injured', label: 'Injured' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'inactive', label: 'Inactive' },
];
export const EVENT_TYPE_OPTIONS: SelectOption[] = [
  { value: 'practice', label: 'Practice' },
  { value: 'game', label: 'Game' },
  { value: 'tryout', label: 'Tryout' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'other', label: 'Other' },
];
export const EVENT_STATUS_OPTIONS: SelectOption[] = [
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
];
export const HOME_AWAY_OPTIONS: SelectOption[] = [{ value: 'home', label: 'Home' }, { value: 'away', label: 'Away' }, { value: 'neutral', label: 'Neutral' }];
export const ATTENDANCE_OPTIONS: SelectOption[] = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'late', label: 'Late' },
  { value: 'excused', label: 'Excused' },
];
export const RSVP_OPTIONS = [
  { value: 'going' as const, label: 'Going' },
  { value: 'maybe' as const, label: 'Maybe' },
  { value: 'not_going' as const, label: 'Not Going' },
];
export const STAFF_ROLE_OPTIONS: SelectOption[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'coach', label: 'Coach' },
  { value: 'viewer', label: 'Viewer' },
];
export const ROLE_FILTER_OPTIONS: SelectOption[] = [...STAFF_ROLE_OPTIONS, { value: 'player', label: 'Player' }];
