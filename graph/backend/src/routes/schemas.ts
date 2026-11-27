import { z } from 'zod';
import { clean_string, clean_text } from '../utils/schemas.js';
import {
  BARANGAYS,
  CASE_STATUSES,
  CHECKIN_STATUSES,
  DETECTIONS,
  DISTANCES,
  MASKS,
  PERSON_STATUSES,
  PLACE_TYPES,
  QUARANTINE_KINDS,
  QUARANTINE_LOCATIONS,
  QUARANTINE_STATUSES,
  SETTINGS,
  SEVERITIES,
  SEXES,
  TASK_KINDS,
  TASK_STATUSES,
  TEST_RESULTS,
  TEST_TYPES,
  TRANSMISSION_MODES,
  VENTILATION,
} from '../domain/constants.js';

export const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'use a date like 2026-01-31').refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'not a real date');

export const iso_time = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), 'not a valid date and time')
  .transform((value) => new Date(value).toISOString());

const id = z.number().int().positive();
const nullable_id = id.nullable();
const optional_text = (max: number) => clean_text(0, max);
const optional_line = (max: number) => clean_string(0, max);
const lat = z.number().min(-90).max(90).nullable();
const lng = z.number().min(-180).max(180).nullable();

export const person_schema = z.object({
  first_name: clean_string(1, 60),
  last_name: clean_string(1, 60),
  sex: z.enum(SEXES),
  birth_date: ymd,
  contact_number: optional_line(30),
  email: optional_line(120),
  address: optional_line(160),
  barangay: z.enum(BARANGAYS),
  lat,
  lng,
  household_id: nullable_id,
  occupation: optional_line(80),
  workplace_id: nullable_id,
  is_healthcare_worker: z.boolean(),
  vaccine_doses: z.number().int().min(0).max(6),
  last_vaccine_date: ymd.nullable(),
  comorbidities: optional_line(200),
  notes: optional_text(1000),
});

export const household_schema = z.object({
  name: clean_string(1, 80),
  address: optional_line(160),
  barangay: z.enum(BARANGAYS),
  lat,
  lng,
});

export const place_schema = z.object({
  name: clean_string(1, 100),
  type: z.enum(PLACE_TYPES),
  address: optional_line(160),
  barangay: z.enum(BARANGAYS),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  capacity: z.number().int().positive().nullable(),
  is_indoor: z.boolean(),
  ventilation: z.enum(VENTILATION),
  is_closed: z.boolean(),
  closed_reason: optional_line(200),
  notes: optional_text(1000),
});

export const visit_schema = z.object({
  person_id: id,
  place_id: id,
  arrived_at: iso_time,
  departed_at: iso_time,
  mask_worn: z.boolean(),
  notes: optional_text(500),
});

export const contact_schema = z.object({
  person_a_id: id,
  person_b_id: id,
  contact_at: iso_time,
  duration_min: z.number().int().min(1).max(1440),
  distance: z.enum(DISTANCES),
  mask: z.enum(MASKS),
  setting: z.enum(SETTINGS),
  place_id: nullable_id,
  notes: optional_text(500),
});

export const case_schema = z.object({
  person_id: id,
  disease_id: id,
  status: z.enum(CASE_STATUSES),
  severity: z.enum(SEVERITIES),
  detection: z.enum(DETECTIONS),
  onset_date: ymd.nullable(),
  reported_date: ymd,
  confirmed_date: ymd.nullable(),
  outcome_date: ymd.nullable(),
  symptoms: optional_line(300),
  hospitalized: z.boolean(),
  hospital_id: nullable_id,
  infected_by_id: nullable_id,
  source_note: optional_line(300),
  notes: optional_text(1000),
});

export const test_schema = z.object({
  person_id: id,
  disease_id: id,
  test_type: z.enum(TEST_TYPES),
  taken_at: iso_time,
  result: z.enum(TEST_RESULTS),
  lab_name: optional_line(100),
  notes: optional_text(500),
});

export const quarantine_schema = z.object({
  person_id: id,
  case_id: nullable_id,
  kind: z.enum(QUARANTINE_KINDS),
  location: z.enum(QUARANTINE_LOCATIONS),
  start_date: ymd,
  end_date: ymd,
  status: z.enum(QUARANTINE_STATUSES),
  reason: optional_line(200),
});

export const checkin_schema = z.object({
  checked_at: iso_time,
  temperature_c: z.number().min(30).max(45).nullable(),
  symptoms: optional_line(300),
  status: z.enum(CHECKIN_STATUSES),
  notes: optional_text(500),
});

export const task_schema = z.object({
  person_id: id,
  case_id: nullable_id,
  kind: z.enum(TASK_KINDS),
  title: clean_string(1, 120),
  due_date: ymd,
  status: z.enum(TASK_STATUSES),
  assigned_to: nullable_id,
  notes: optional_text(500),
});

export const disease_schema = z
  .object({
    name: clean_string(1, 80),
    code: optional_line(20),
    transmission: z.enum(TRANSMISSION_MODES),
    incubation_min_days: z.number().int().min(0).max(60),
    incubation_max_days: z.number().int().min(0).max(60),
    presymptomatic_days: z.number().int().min(0).max(14),
    infectious_days: z.number().int().min(1).max(60),
    quarantine_days: z.number().int().min(1).max(60),
    close_contact_minutes: z.number().int().min(1).max(240),
    base_transmissibility: z.number().min(0.01).max(1),
    notes: optional_text(1000),
  });

export const status_filter = z.enum(PERSON_STATUSES);
