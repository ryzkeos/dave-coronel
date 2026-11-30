export type Role = 'admin' | 'tracer' | 'viewer';

export interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  avatar?: string | null;
}

export type PersonStatus = 'healthy' | 'exposed' | 'suspected' | 'confirmed' | 'recovered' | 'deceased';
export type RiskBand = 'high' | 'medium' | 'low';

export interface Disease {
  id: number;
  name: string;
  code: string;
  transmission: string;
  incubation_min_days: number;
  incubation_max_days: number;
  presymptomatic_days: number;
  infectious_days: number;
  quarantine_days: number;
  close_contact_minutes: number;
  base_transmissibility: number;
  notes: string;
  case_count?: number;
}

export interface MapArea {
  id: number;
  name: string;
  center: [number, number];
  bounds: number[];
  barangays: string[];
  place_count: number;
  road_km: number;
  road_segments: number;
  is_active: boolean;
  has_roads: boolean;
  created_at: string;
}

export interface RoadSegment {
  c: number;
  p: [number, number][];
}

export interface RouteOption {
  id: number;
  found: boolean;
  distance_m: number;
  minutes: number;
  path: [number, number][];
  passes: { place_id: number; name: string; infectious_visitors: number }[];
  exposure: number;
}

export interface RouteResponse {
  mode: 'walk' | 'drive';
  found: boolean;
  routes: RouteOption[];
  distance_m: number;
  minutes: number;
  path: [number, number][];
}

export interface SuspectItem {
  person_id: number;
  kind: 'contact' | 'source';
  risk: number;
  band: 'high' | 'medium' | 'low';
  depth: number;
  case_person_id: number;
  lat: number | null;
  lng: number | null;
  person: PersonCard | null;
  places: { id: number; name: string; type: string }[];
  road_m: number | null;
  walk_minutes: number | null;
  priority: number;
}

export interface SuspectsResponse {
  cases: (PersonCard & { lat: number | null; lng: number | null })[];
  suspects: SuspectItem[];
  unplaced: number;
  focus: (PersonCard & { lat: number | null; lng: number | null }) | null;
}

export interface Meta {
  area: MapArea | null;
  barangays: string[];
  person_statuses: string[];
  sexes: string[];
  place_types: string[];
  ventilation: string[];
  distances: string[];
  masks: string[];
  settings: string[];
  case_statuses: string[];
  severities: string[];
  detections: string[];
  test_types: string[];
  test_results: string[];
  quarantine_kinds: string[];
  quarantine_locations: string[];
  quarantine_statuses: string[];
  checkin_statuses: string[];
  task_kinds: string[];
  task_statuses: string[];
  alert_types: string[];
  transmission_modes: string[];
  diseases: { id: number; name: string; code: string }[];
  staff: { id: number; name: string; role: string }[];
}

export interface Person {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  sex: string;
  birth_date: string;
  age: number;
  contact_number: string;
  email: string;
  address: string;
  barangay: string;
  lat: number | null;
  lng: number | null;
  household_id: number | null;
  household_name: string | null;
  occupation: string;
  workplace_id: number | null;
  workplace_name: string | null;
  is_healthcare_worker: number;
  vaccine_doses: number;
  last_vaccine_date: string | null;
  comorbidities: string;
  status: PersonStatus;
  notes: string;
  contact_count?: number;
  visit_count?: number;
}

export interface PersonCard {
  id: number;
  full_name: string;
  status: PersonStatus;
  barangay: string;
  sex: string;
  birth_date: string;
  vaccine_doses: number;
  contact_number: string;
  household_id: number | null;
  case_id: number | null;
  case_status: string | null;
  severity: string | null;
  lat: number | null;
  lng: number | null;
}

export interface Place {
  id: number;
  name: string;
  type: string;
  address: string;
  barangay: string;
  lat: number;
  lng: number;
  capacity: number | null;
  is_indoor: number;
  ventilation: string;
  is_closed: number;
  closed_reason: string;
  notes: string;
  visit_count?: number;
}

export interface PlaceCard {
  id: number;
  name: string;
  type: string;
  barangay: string;
  lat: number;
  lng: number;
}

export interface ListResponse<T> {
  items: T[];
  total: number;
}

export interface EpiDay {
  date: string;
  new_cases: number;
  average_7d: number;
  cumulative: number;
  active: number;
}

export interface Epi {
  curve: EpiDay[];
  total_cases: number;
  active_cases: number;
  recovered: number;
  deceased: number;
  hospitalized: number;
  new_last_7d: number;
  new_prev_7d: number;
  growth_rate: number | null;
  doubling_days: number | null;
  r_estimate: number | null;
  case_fatality: number | null;
  severity: Record<string, number>;
  by_barangay: { barangay: string; cases: number; active: number; people: number; attack_rate: number }[];
  by_age: { group: string; cases: number }[];
  by_sex: { sex: string; cases: number }[];
}

export interface AlertItem {
  id: number;
  type: string;
  body: string;
  person_id: number | null;
  case_id: number | null;
  place_id: number | null;
  person_name?: string | null;
  place_name?: string | null;
  acknowledged_at: string | null;
  acknowledged_by_name?: string | null;
  created_at: string;
}

export interface Dashboard {
  disease: Disease;
  epi: Epi;
  totals: Record<string, number | null>;
  status_counts: { status: string; count: number }[];
  network: { clusters: number; superspreaders: number; r_effective: number | null; key_connectors: number };
  hotspots: Hotspot[];
  quarantine_ending: { id: number; person_id: number; end_date: string; kind: string; person_name: string; barangay: string }[];
  tasks: { id: number; title: string; kind: string; due_date: string; person_id: number; person_name: string }[];
  alerts: AlertItem[];
}

export interface Hotspot {
  place_id: number;
  infectious_visitors: number;
  exposed_people: number;
  exposure_minutes: number;
  risk_score: number;
  first_at: string | null;
  last_at: string | null;
  place: Place | null;
}

export interface TraceHit {
  person_id: number;
  depth: number;
  risk: number;
  band: RiskBand;
  parent_id: number;
  path: number[];
  path_names: string[];
  is_case: boolean;
  recommendation: 'quarantine_and_test' | 'test_and_monitor' | 'monitor';
  quarantine_from: string;
  quarantine_end: string;
  test_on: string;
  person: PersonCard | null;
  parent: PersonCard | null;
  places: PlaceCard[];
  summary: {
    events: number;
    total_minutes: number;
    settings: string[];
    closest: string;
    masks: string;
    first_at: number | null;
    last_at: number | null;
  };
}

export interface TraceEdge {
  a: number;
  b: number;
  risk: number;
  minutes: number;
  settings: string[];
}

export interface TraceResponse {
  index: PersonCard;
  disease: Disease;
  window: { from: string; to: string; basis: string };
  depth: number;
  counts: { high: number; medium: number; low: number; total: number };
  by_depth: Record<string, number>;
  settings: Record<string, number>;
  hits: TraceHit[];
  nodes: PersonCard[];
  edges: TraceEdge[];
  places: { place_id: number; contacts: number; place: PlaceCard | null }[];
  households: { household_id: number; members: number[] }[];
}

export interface NetworkNode extends PersonCard {
  degree: number;
  strength: number;
  betweenness: number;
  closeness: number;
  is_articulation: boolean;
}

export interface NetworkEdge {
  a: number;
  b: number;
  risk: number;
  minutes: number;
  settings: string[];
  events?: number;
}

export interface NetworkResponse {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
  total_people: number;
}

export interface RankedPerson {
  person_id: number;
  degree: number;
  strength: number;
  betweenness: number;
  closeness: number;
  is_articulation: boolean;
  person: PersonCard | null;
}

export interface AnalysisResponse {
  stats: { people: number; links: number; density: number; average_degree: number; clusters_with_cases: number; largest_cluster: number };
  top_degree: RankedPerson[];
  top_strength: RankedPerson[];
  top_betweenness: RankedPerson[];
  top_closeness: RankedPerson[];
  articulation: RankedPerson[];
  clusters: {
    id: number;
    size: number;
    cases: number;
    barangays: { name: string; count: number }[];
    top_place: PlaceCard | null;
    first_onset: string | null;
    last_onset: string | null;
    people: (PersonCard | null)[];
  }[];
  transmission: {
    roots: number;
    r_effective: number | null;
    mean_secondary: number;
    generations: number;
    superspreaders: { person: PersonCard | null; secondary: number }[];
  };
}

export interface PathResponse {
  strongest: { probability: number; hops: { person_id: number; risk_from_previous: number; minutes: number; settings: string[]; person: PersonCard | null }[] } | null;
  shortest: (PersonCard | null)[] | null;
}

export interface SourceResponse {
  person: PersonCard;
  exposure_from: string;
  exposure_to: string;
  community_acquired: boolean;
  infectious_basis: string | null;
  candidates: {
    person_id: number;
    score: number;
    confidence: number;
    risk: number;
    serial_interval_days: number | null;
    events: number;
    settings: string[];
    already_linked: boolean;
    person: PersonCard | null;
    places: PlaceCard[];
  }[];
  exposure_places: { place_id: number; infectious_visitors: number; minutes: number; place: PlaceCard | null }[];
}

export interface TreeResponse {
  nodes: { person_id: number; case_id: number; generation: number; infected_by: number | null; secondary: number; person: PersonCard | null }[];
  roots: number[];
  r_effective: number | null;
  mean_secondary: number;
  superspreaders: number[];
}

export interface SimulationDay {
  day: number;
  susceptible: number;
  exposed: number;
  infectious: number;
  recovered: number;
  quarantined: number;
  new_infections: number;
  infectious_low: number;
  infectious_high: number;
}

export interface SimulationOutcome {
  curve: SimulationDay[];
  peak_day: number;
  peak_infectious: number;
  total_infected: number;
  attack_rate: number;
  population: number;
}

export interface SimulationResponse {
  scenario: SimulationOutcome;
  baseline: SimulationOutcome | null;
  averted: number | null;
  seeds: (PersonCard | null)[];
}

export interface Case {
  id: number;
  person_id: number;
  person_name: string;
  barangay: string;
  disease_id: number;
  disease_name: string;
  status: string;
  severity: string;
  detection: string;
  onset_date: string | null;
  reported_date: string;
  confirmed_date: string | null;
  outcome_date: string | null;
  symptoms: string;
  hospitalized: number;
  hospital_id: number | null;
  infected_by_id: number | null;
  infected_by_name: string | null;
  source_note: string;
  notes: string;
}

export interface TimelineEntry {
  at: string;
  kind: string;
  title: string;
  detail: string;
}
