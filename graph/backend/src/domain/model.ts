import type { Distance, Mask, PersonStatus, Setting, Ventilation } from './constants.js';

export interface DiseaseRow {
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
}

export interface PersonRow {
  id: number;
  first_name: string;
  last_name: string;
  sex: string;
  birth_date: string;
  contact_number: string;
  email: string;
  address: string;
  barangay: string;
  lat: number | null;
  lng: number | null;
  household_id: number | null;
  occupation: string;
  workplace_id: number | null;
  is_healthcare_worker: number;
  vaccine_doses: number;
  last_vaccine_date: string | null;
  comorbidities: string;
  status: PersonStatus;
  notes: string;
}

export interface PlaceRow {
  id: number;
  name: string;
  type: string;
  address: string;
  barangay: string;
  lat: number;
  lng: number;
  capacity: number | null;
  is_indoor: number;
  ventilation: Ventilation;
  is_closed: number;
  closed_reason: string;
  notes: string;
}

export interface CaseRow {
  id: number;
  person_id: number;
  disease_id: number;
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
  source_note: string;
  notes: string;
}

export interface VisitRow {
  id: number;
  person_id: number;
  place_id: number;
  arrived_at: string;
  departed_at: string;
  mask_worn: number;
}

export interface ContactRow {
  id: number;
  person_a_id: number;
  person_b_id: number;
  contact_at: string;
  duration_min: number;
  distance: Distance;
  mask: Mask;
  setting: Setting;
  place_id: number | null;
  notes: string;
}

export interface TestRow {
  id: number;
  person_id: number;
  disease_id: number;
  test_type: string;
  taken_at: string;
  result: string;
}

export interface QuarantineRow {
  id: number;
  person_id: number;
  case_id: number | null;
  kind: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
}

export interface ContactEvent {
  a: number;
  b: number;
  at: number | null;
  duration_min: number;
  distance: Distance;
  mask: Mask;
  setting: Setting;
  place_id: number | null;
  source: 'reported' | 'derived' | 'household';
}
