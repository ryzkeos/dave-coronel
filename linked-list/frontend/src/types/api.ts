export type Role = 'admin' | 'coach' | 'player' | 'viewer';

export type ApiMeta = { page: number; page_size: number; total: number };
export type Paged<T> = { data: T[]; meta: ApiMeta };

export type AuthUser = {
  id: number;
  email: string;
  display_name: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  player_id: number | null;
};

export type Position = { id: number; sport_id: number; name: string; abbreviation: string; sort_order: number };

export type Sport = {
  id: number;
  name: string;
  roster_limit: number;
  players_on_field: number;
  jersey_min: number;
  jersey_max: number;
  is_active: boolean;
  team_count: number;
  positions: Position[];
};

export type Division = 'men' | 'women' | 'mixed';

export type Team = {
  id: number;
  sport_id: number;
  sport_name: string;
  name: string;
  season: string;
  division: Division;
  min_age: number | null;
  max_age: number | null;
  coach_id: number | null;
  coach_name: string | null;
  roster_limit: number | null;
  roster_limit_effective: number;
  roster_count: number;
  open_slots: number;
  pending_applications: number | null;
  players_on_field: number;
  jersey_min: number;
  jersey_max: number;
  home_venue: string | null;
  description: string | null;
  is_active: boolean;
};

export type RosterStatus = 'active' | 'injured' | 'suspended' | 'inactive';

export type RosterRow = {
  id: number;
  player_id: number;
  jersey_number: number;
  status: RosterStatus;
  is_captain: boolean;
  joined_at: string;
  position_id: number;
  prev_id: number | null;
  next_id: number | null;
  lineup_position: number;
  first_name: string;
  last_name: string;
  photo_url: string | null;
  position_name: string;
  position_abbreviation: string;
  age?: number | null;
  height_cm?: number | null;
  weight_kg?: number | null;
  phone?: string | null;
};

export type PlayerListRow = {
  id: number;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  birth_date: string;
  age: number | null;
  sex: 'male' | 'female';
  phone: string;
  email: string;
  photo_url: string | null;
  preferred_sport_id: number | null;
  preferred_sport_name: string | null;
  preferred_position_name: string | null;
  pending_applications: number;
  current_teams: string | null;
};

export type PlayerHistoryRoster = {
  id: number;
  jersey_number: number;
  status: RosterStatus;
  is_captain: boolean;
  joined_at: string;
  left_at: string | null;
  left_reason: string | null;
  team_id: number;
  team_name: string;
  season: string;
  sport_name: string;
  position_name: string;
  position_abbreviation: string;
};

export type ApplicationStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'released';

export type PlayerHistoryApplication = {
  id: number;
  status: ApplicationStatus;
  message: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  team_id: number;
  team_name: string;
  season: string;
  sport_name: string;
};

export type PlayerDetail = {
  id: number;
  user_id: number;
  email: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  birth_date: string;
  age: number | null;
  sex: 'male' | 'female';
  nationality: string | null;
  phone: string;
  address_line: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  country: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  dominant_hand: 'right' | 'left' | 'both' | null;
  blood_type: string | null;
  medical_conditions: string | null;
  allergies: string | null;
  emergency_contact_name: string;
  emergency_contact_relationship: string;
  emergency_contact_phone: string;
  guardian_name: string | null;
  guardian_phone: string | null;
  school: string | null;
  year_level: string | null;
  experience: string | null;
  achievements: string | null;
  preferred_sport_id: number | null;
  preferred_sport_name: string | null;
  preferred_position_id: number | null;
  preferred_position_name: string | null;
  preferred_jersey_number: number | null;
  photo_url: string | null;
  waiver_accepted_at: string | null;
  created_at: string;
  applications?: PlayerHistoryApplication[];
  roster?: PlayerHistoryRoster[];
};

export type Application = {
  id: number;
  player_id: number;
  team_id: number;
  preferred_position_id: number | null;
  preferred_position_name: string | null;
  preferred_jersey_number: number | null;
  message: string | null;
  status: ApplicationStatus;
  review_note: string | null;
  reviewed_at: string | null;
  created_at: string;
  player_name: string;
  age: number | null;
  sex: 'male' | 'female';
  team_name: string;
  season: string;
  sport_id: number;
  sport_name: string;
  height_cm: number | null;
  weight_kg: number | null;
};

export type EventType = 'practice' | 'game' | 'tryout' | 'meeting' | 'other';
export type EventStatus = 'scheduled' | 'cancelled' | 'completed';
export type Rsvp = 'going' | 'not_going' | 'maybe';
export type AttendanceValue = 'present' | 'absent' | 'late' | 'excused';

export type TeamEvent = {
  id: number;
  team_id: number;
  team_name: string;
  sport_name: string;
  type: EventType;
  title: string;
  description: string | null;
  location: string | null;
  opponent: string | null;
  home_away: 'home' | 'away' | 'neutral' | null;
  start_at: string;
  end_at: string;
  status: EventStatus;
  score_for: number | null;
  score_against: number | null;
  my_rsvp: Rsvp | null;
  can_rsvp: boolean;
  can_manage: boolean;
};

export type AttendanceRow = {
  player_id: number;
  jersey_number: number;
  first_name: string;
  last_name: string;
  position_abbreviation: string;
  rsvp: Rsvp | null;
  attendance: AttendanceValue | null;
  note: string | null;
};

export type ManagedUser = {
  id: number;
  email: string;
  display_name: string;
  role: Role;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
};

export type AuditRow = {
  id: number;
  action: string;
  entity: string;
  entity_id: number | null;
  detail: string | null;
  created_at: string;
  actor_name: string | null;
};

export type DashboardData = {
  scope: Role;
  teams?: number;
  rostered_players?: number;
  pending_applications?: number;
  upcoming_events?: number;
  total_players?: number | null;
  open_slots?: Array<{ id: number; name: string; season: string; roster_limit: number; roster_count: number }>;
  active_teams?: Array<{ id: number; jersey_number: number; team_id: number; team_name: string; position_name: string }>;
};
