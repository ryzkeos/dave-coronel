import type { Db } from './connection.js';

const NOW_UTC = `(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS "user" (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin', 'tracer', 'viewer'))
);

CREATE TABLE IF NOT EXISTS session (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(user_id);
CREATE INDEX IF NOT EXISTS idx_session_expires ON session(expires_at);

CREATE TABLE IF NOT EXISTS disease (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  code TEXT NOT NULL DEFAULT '',
  transmission TEXT NOT NULL DEFAULT 'droplet' CHECK (transmission IN ('airborne', 'droplet', 'contact', 'vector', 'bloodborne')),
  incubation_min_days INTEGER NOT NULL CHECK (incubation_min_days >= 0),
  incubation_max_days INTEGER NOT NULL CHECK (incubation_max_days >= incubation_min_days),
  presymptomatic_days INTEGER NOT NULL DEFAULT 2 CHECK (presymptomatic_days >= 0),
  infectious_days INTEGER NOT NULL CHECK (infectious_days > 0),
  quarantine_days INTEGER NOT NULL CHECK (quarantine_days > 0),
  close_contact_minutes INTEGER NOT NULL DEFAULT 15 CHECK (close_contact_minutes > 0),
  base_transmissibility REAL NOT NULL DEFAULT 0.35 CHECK (base_transmissibility > 0 AND base_transmissibility <= 1),
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS household (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  barangay TEXT NOT NULL,
  lat REAL,
  lng REAL
);

CREATE TABLE IF NOT EXISTS place (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('home', 'school', 'workplace', 'market', 'church', 'hospital', 'clinic', 'mall', 'transport', 'restaurant', 'park', 'gym', 'government', 'barangay_hall', 'other')),
  address TEXT NOT NULL DEFAULT '',
  barangay TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  is_indoor INTEGER NOT NULL DEFAULT 1 CHECK (is_indoor IN (0, 1)),
  ventilation TEXT NOT NULL DEFAULT 'fair' CHECK (ventilation IN ('poor', 'fair', 'good')),
  is_closed INTEGER NOT NULL DEFAULT 0 CHECK (is_closed IN (0, 1)),
  closed_reason TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_place_barangay ON place(barangay);

CREATE TABLE IF NOT EXISTS person (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  sex TEXT NOT NULL CHECK (sex IN ('female', 'male', 'other')),
  birth_date TEXT NOT NULL,
  contact_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  barangay TEXT NOT NULL,
  lat REAL,
  lng REAL,
  household_id INTEGER REFERENCES household(id) ON DELETE SET NULL,
  occupation TEXT NOT NULL DEFAULT '',
  workplace_id INTEGER REFERENCES place(id) ON DELETE SET NULL,
  is_healthcare_worker INTEGER NOT NULL DEFAULT 0 CHECK (is_healthcare_worker IN (0, 1)),
  vaccine_doses INTEGER NOT NULL DEFAULT 0 CHECK (vaccine_doses BETWEEN 0 AND 6),
  last_vaccine_date TEXT,
  comorbidities TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'healthy' CHECK (status IN ('healthy', 'exposed', 'suspected', 'confirmed', 'recovered', 'deceased')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_person_barangay ON person(barangay);
CREATE INDEX IF NOT EXISTS idx_person_status ON person(status);
CREATE INDEX IF NOT EXISTS idx_person_household ON person(household_id);

CREATE TABLE IF NOT EXISTS visit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  place_id INTEGER NOT NULL REFERENCES place(id) ON DELETE CASCADE,
  arrived_at TEXT NOT NULL,
  departed_at TEXT NOT NULL,
  mask_worn INTEGER NOT NULL DEFAULT 1 CHECK (mask_worn IN (0, 1)),
  notes TEXT NOT NULL DEFAULT '',
  CHECK (departed_at > arrived_at)
);
CREATE INDEX IF NOT EXISTS idx_visit_person ON visit(person_id, arrived_at);
CREATE INDEX IF NOT EXISTS idx_visit_place ON visit(place_id, arrived_at);

CREATE TABLE IF NOT EXISTS contact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_a_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  person_b_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  contact_at TEXT NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  distance TEXT NOT NULL DEFAULT 'near' CHECK (distance IN ('close', 'near', 'far')),
  mask TEXT NOT NULL DEFAULT 'none' CHECK (mask IN ('none', 'one', 'both')),
  setting TEXT NOT NULL DEFAULT 'community' CHECK (setting IN ('household', 'workplace', 'school', 'transport', 'social', 'healthcare', 'community', 'religious')),
  place_id INTEGER REFERENCES place(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC},
  CHECK (person_a_id <> person_b_id)
);
CREATE INDEX IF NOT EXISTS idx_contact_a ON contact(person_a_id, contact_at);
CREATE INDEX IF NOT EXISTS idx_contact_b ON contact(person_b_id, contact_at);

CREATE TABLE IF NOT EXISTS case_record (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  disease_id INTEGER NOT NULL REFERENCES disease(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'suspected' CHECK (status IN ('suspected', 'probable', 'confirmed', 'recovered', 'deceased', 'ruled_out')),
  severity TEXT NOT NULL DEFAULT 'mild' CHECK (severity IN ('asymptomatic', 'mild', 'moderate', 'severe', 'critical')),
  detection TEXT NOT NULL DEFAULT 'community' CHECK (detection IN ('index', 'contact_traced', 'community', 'screening')),
  onset_date TEXT,
  reported_date TEXT NOT NULL,
  confirmed_date TEXT,
  outcome_date TEXT,
  symptoms TEXT NOT NULL DEFAULT '',
  hospitalized INTEGER NOT NULL DEFAULT 0 CHECK (hospitalized IN (0, 1)),
  hospital_id INTEGER REFERENCES place(id) ON DELETE SET NULL,
  infected_by_id INTEGER REFERENCES person(id) ON DELETE SET NULL,
  source_note TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_case_person ON case_record(person_id);
CREATE INDEX IF NOT EXISTS idx_case_status ON case_record(status);
CREATE INDEX IF NOT EXISTS idx_case_onset ON case_record(onset_date);

CREATE TABLE IF NOT EXISTS lab_test (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  disease_id INTEGER NOT NULL REFERENCES disease(id) ON DELETE RESTRICT,
  test_type TEXT NOT NULL CHECK (test_type IN ('rt_pcr', 'antigen', 'antibody', 'rapid')),
  taken_at TEXT NOT NULL,
  result TEXT NOT NULL DEFAULT 'pending' CHECK (result IN ('positive', 'negative', 'inconclusive', 'pending')),
  lab_name TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_test_person ON lab_test(person_id, taken_at);

CREATE TABLE IF NOT EXISTS quarantine (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  case_id INTEGER REFERENCES case_record(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('isolation', 'quarantine')),
  location TEXT NOT NULL DEFAULT 'home' CHECK (location IN ('home', 'facility', 'hospital')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'violated', 'released_early')),
  reason TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_quarantine_person ON quarantine(person_id);
CREATE INDEX IF NOT EXISTS idx_quarantine_status ON quarantine(status, end_date);

CREATE TABLE IF NOT EXISTS checkin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  quarantine_id INTEGER NOT NULL REFERENCES quarantine(id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  checked_at TEXT NOT NULL,
  temperature_c REAL CHECK (temperature_c IS NULL OR temperature_c BETWEEN 30 AND 45),
  symptoms TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'symptomatic', 'unreachable')),
  notes TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_checkin_quarantine ON checkin(quarantine_id, checked_at);

CREATE TABLE IF NOT EXISTS task (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  case_id INTEGER REFERENCES case_record(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('call', 'visit', 'test', 'monitor', 'other')),
  title TEXT NOT NULL,
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'cancelled')),
  assigned_to INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_task_status ON task(status, due_date);

CREATE TABLE IF NOT EXISTS alert (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK (type IN ('new_case', 'high_risk_contact', 'quarantine_ending', 'missed_checkin', 'cluster', 'hotspot', 'symptomatic_checkin')),
  body TEXT NOT NULL,
  person_id INTEGER REFERENCES person(id) ON DELETE CASCADE,
  case_id INTEGER REFERENCES case_record(id) ON DELETE CASCADE,
  place_id INTEGER REFERENCES place(id) ON DELETE CASCADE,
  dedupe_key TEXT UNIQUE,
  acknowledged_by INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  acknowledged_at TEXT,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_alert_open ON alert(acknowledged_at, created_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id INTEGER REFERENCES "user"(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id INTEGER,
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);
CREATE INDEX IF NOT EXISTS idx_audit_log_created ON audit_log(created_at);

CREATE TABLE IF NOT EXISTS map_area (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  center_lat REAL NOT NULL,
  center_lng REAL NOT NULL,
  bounds TEXT NOT NULL DEFAULT '[]',
  barangays TEXT NOT NULL DEFAULT '[]',
  boundary_shapes TEXT NOT NULL DEFAULT '[]',
  place_count INTEGER NOT NULL DEFAULT 0,
  road_km REAL NOT NULL DEFAULT 0,
  road_segments INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT ${NOW_UTC}
);

CREATE TABLE IF NOT EXISTS map_graph (
  area_id INTEGER PRIMARY KEY REFERENCES map_area(id) ON DELETE CASCADE,
  data BLOB NOT NULL
);
`;

export function apply_schema(database: Db): void {
  database.exec(SCHEMA_SQL);
  const columns = database.prepare(`PRAGMA table_info("user")`).all() as { name: string }[];
  for (const column of ['phone', 'avatar']) {
    if (!columns.some((item) => item.name === column)) database.exec(`ALTER TABLE "user" ADD COLUMN ${column} TEXT`);
  }
}
