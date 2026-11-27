export const PERSON_STATUSES = ['healthy', 'exposed', 'suspected', 'confirmed', 'recovered', 'deceased'] as const;
export const SEXES = ['female', 'male', 'other'] as const;
export const PLACE_TYPES = [
  'home',
  'school',
  'workplace',
  'market',
  'church',
  'hospital',
  'clinic',
  'mall',
  'transport',
  'restaurant',
  'park',
  'gym',
  'government',
  'barangay_hall',
  'other',
] as const;
export const VENTILATION = ['poor', 'fair', 'good'] as const;
export const DISTANCES = ['close', 'near', 'far'] as const;
export const MASKS = ['none', 'one', 'both'] as const;
export const SETTINGS = [
  'household',
  'workplace',
  'school',
  'transport',
  'social',
  'healthcare',
  'community',
  'religious',
] as const;
export const CASE_STATUSES = ['suspected', 'probable', 'confirmed', 'recovered', 'deceased', 'ruled_out'] as const;
export const SEVERITIES = ['asymptomatic', 'mild', 'moderate', 'severe', 'critical'] as const;
export const DETECTIONS = ['index', 'contact_traced', 'community', 'screening'] as const;
export const TEST_TYPES = ['rt_pcr', 'antigen', 'antibody', 'rapid'] as const;
export const TEST_RESULTS = ['positive', 'negative', 'inconclusive', 'pending'] as const;
export const QUARANTINE_KINDS = ['isolation', 'quarantine'] as const;
export const QUARANTINE_LOCATIONS = ['home', 'facility', 'hospital'] as const;
export const QUARANTINE_STATUSES = ['active', 'completed', 'violated', 'released_early'] as const;
export const CHECKIN_STATUSES = ['ok', 'symptomatic', 'unreachable'] as const;
export const TASK_KINDS = ['call', 'visit', 'test', 'monitor', 'other'] as const;
export const TASK_STATUSES = ['open', 'done', 'cancelled'] as const;
export const ALERT_TYPES = [
  'new_case',
  'high_risk_contact',
  'quarantine_ending',
  'missed_checkin',
  'cluster',
  'hotspot',
  'symptomatic_checkin',
] as const;
export const TRANSMISSION_MODES = ['airborne', 'droplet', 'contact', 'vector', 'bloodborne'] as const;
export const CONTACT_SOURCES = ['reported', 'derived'] as const;

export const BARANGAYS = [
  'Arkong Bato',
  'Bagbaguin',
  'Balangkas',
  'Bignay',
  'Bisig',
  'Canumay East',
  'Canumay West',
  'Coloong',
  'Dalandanan',
  'Hen. T. de Leon',
  'Isla',
  'Karuhatan',
  'Lawang Bato',
  'Lingunan',
  'Mabolo',
  'Malanday',
  'Malinta',
  'Mapulang Lupa',
  'Marulas',
  'Maysan',
  'Palasan',
  'Parada',
  'Pariancillo Villa',
  'Paso de Blas',
  'Pasolo',
  'Poblacion',
  'Pulo',
  'Punturin',
  'Rincon',
  'Tagalag',
  'Ugong',
  'Viente Reales',
  'Wawang Pulo',
] as const;

export type PersonStatus = (typeof PERSON_STATUSES)[number];
export type Distance = (typeof DISTANCES)[number];
export type Mask = (typeof MASKS)[number];
export type Setting = (typeof SETTINGS)[number];
export type Ventilation = (typeof VENTILATION)[number];
