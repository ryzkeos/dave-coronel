import type { Distance, Mask, Setting, Ventilation } from './constants.js';
import { DAY_MS } from '../utils/time.js';
import type { ContactEvent, DiseaseRow, PersonRow, PlaceRow } from './model.js';

const DISTANCE_FACTOR: Record<Distance, number> = { close: 1, near: 0.6, far: 0.25 };
const MASK_FACTOR: Record<Mask, number> = { none: 1, one: 0.55, both: 0.25 };
const VENTILATION_FACTOR: Record<Ventilation, number> = { poor: 1.3, fair: 1, good: 0.75 };
const SETTING_FACTOR: Record<Setting, number> = {
  household: 1.25,
  workplace: 1,
  school: 1,
  transport: 1.1,
  social: 1,
  healthcare: 0.9,
  community: 1,
  religious: 1.05,
};
const VACCINE_FACTOR = [1, 0.8, 0.55, 0.4, 0.35, 0.35, 0.35];
const WANING_DAYS = 180;

export function vaccine_factor(person: PersonRow | undefined, at: number | null): number {
  if (!person) return 1;
  const base = VACCINE_FACTOR[Math.min(person.vaccine_doses, VACCINE_FACTOR.length - 1)];
  if (person.vaccine_doses === 0 || !person.last_vaccine_date) return base;
  const reference = at ?? Date.now();
  const age_days = (reference - Date.parse(`${person.last_vaccine_date}T00:00:00Z`)) / DAY_MS;
  return age_days > WANING_DAYS ? Math.min(1, base + 0.15) : base;
}

export function environment_factor(event: ContactEvent, place: PlaceRow | undefined): number {
  if (!place) return SETTING_FACTOR[event.setting];
  const indoor = place.is_indoor === 1 ? VENTILATION_FACTOR[place.ventilation] : 0.45;
  return indoor * (event.setting === 'household' ? SETTING_FACTOR.household : 1);
}

export interface RiskContext {
  disease: DiseaseRow;
  place?: PlaceRow;
  target?: PersonRow;
  source_asymptomatic?: boolean;
}

export function edge_risk(event: ContactEvent, context: RiskContext): number {
  const { disease } = context;
  const duration = 1 - Math.exp(-event.duration_min / disease.close_contact_minutes);
  const source = context.source_asymptomatic ? 0.7 : 1;
  const risk =
    disease.base_transmissibility *
    DISTANCE_FACTOR[event.distance] *
    duration *
    MASK_FACTOR[event.mask] *
    environment_factor(event, context.place) *
    vaccine_factor(context.target, event.at) *
    source;
  return Math.max(0, Math.min(0.99, risk));
}

export const combine_risks = (risks: number[]) => 1 - risks.reduce((product, risk) => product * (1 - risk), 1);

export type RiskBand = 'high' | 'medium' | 'low';

export const HIGH_RISK = 0.25;
export const MEDIUM_RISK = 0.08;

export function risk_band(risk: number): RiskBand {
  if (risk >= HIGH_RISK) return 'high';
  if (risk >= MEDIUM_RISK) return 'medium';
  return 'low';
}
