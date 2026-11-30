'use client';

import { useState } from 'react';
import { Button } from '@/components/common/button';
import { Banner } from '@/components/common/banner';
import { CheckField } from '@/components/common/check_field';
import { IconButton } from '@/components/common/icon_button';
import { FormActions, FormGrid, FormSection } from '@/components/common/form_layout';
import { Modal } from '@/components/common/modal';
import { PasswordField, TextArea, TextField } from '@/components/common/text_field';
import { SelectField } from '@/components/common/select_field';
import { DateField } from '@/components/common/date_field';
import { today_string } from '@/shared/utils/date_parts';
import { use_form, type FormValues } from '@/shared/hooks/use_form';
import { use_sports } from '@/shared/hooks/use_sports';
import { age_from_date } from '@/shared/utils/format';
import { BLOOD_OPTIONS, HAND_OPTIONS, SEX_OPTIONS } from '@/shared/utils/options';
import type { PlayerDetail } from '@/types/api';

const PROFILE_KEYS = [
  'first_name', 'middle_name', 'last_name', 'birth_date', 'sex', 'nationality', 'phone',
  'address_line', 'city', 'province', 'postal_code', 'country',
  'height_cm', 'weight_kg', 'dominant_hand', 'blood_type', 'medical_conditions', 'allergies',
  'emergency_contact_name', 'emergency_contact_relationship', 'emergency_contact_phone',
  'guardian_name', 'guardian_phone', 'school', 'year_level', 'experience', 'achievements',
  'preferred_sport_id', 'preferred_position_id', 'preferred_jersey_number',
] as const;

type Key = (typeof PROFILE_KEYS)[number];
type Values = Record<Key | 'email' | 'password' | 'confirm_password', string> & { accept_waiver: boolean };

const initial_values = (player?: PlayerDetail): Values => {
  const values: Record<string, string | boolean> = { email: '', password: '', confirm_password: '', accept_waiver: false };
  for (const key of PROFILE_KEYS) {
    const raw = player ? (player as unknown as Record<string, unknown>)[key] : '';
    values[key] = raw === null || raw === undefined ? '' : String(raw);
  }
  return values as Values;
};

type Props = {
  mode: 'register' | 'edit';
  player?: PlayerDetail;
  submit_label: string;
  on_submit: (payload: Record<string, unknown>) => Promise<void>;
  on_cancel?: () => void;
};

export function PlayerForm({ mode, player, submit_label, on_submit, on_cancel }: Props) {
  const form = use_form<Values & FormValues>(initial_values(player) as Values & FormValues);
  const { values, set, errors, submitting, submit, form_error } = form;
  const { sport_options, positions_for } = use_sports();
  const [waiver_open, set_waiver_open] = useState(false);
  const register = mode === 'register';
  const age = age_from_date(values.birth_date);
  const show_guardian = (age !== null && age < 18) || Boolean(values.guardian_name || values.guardian_phone);

  const text = (key: Key, label: string, extra: { required?: boolean; type?: string; inputMode?: 'numeric' | 'tel'; autoComplete?: string; maxLength?: number } = {}) => (
    <TextField label={label} name={key} value={values[key]} on_change={(value) => set(key, value)} error={errors[key]} {...extra} />
  );

  const handle_submit = (event: React.FormEvent) => {
    event.preventDefault();
    submit(async (current) => {
      if (register) {
        const local: Record<string, string> = {};
        if (current.password !== current.confirm_password) local.confirm_password = 'Passwords do not match.';
        if (!current.accept_waiver) local.accept_waiver = 'You must accept the waiver to register.';
        if (Object.keys(local).length) {
          const { ApiRequestError } = await import('@/services/api');
          throw new ApiRequestError(422, 'validation_error', 'Check the highlighted fields.', local);
        }
      }
      const payload: Record<string, unknown> = {};
      for (const key of PROFILE_KEYS) payload[key] = current[key];
      if (register) {
        payload.email = current.email;
        payload.password = current.password;
        payload.confirm_password = current.confirm_password;
        payload.accept_waiver = current.accept_waiver;
      }
      await on_submit(payload);
    }, values);
  };

  return (
    <form onSubmit={handle_submit} noValidate>
      {form_error ? <Banner tone="error">{form_error}</Banner> : null}
      {register ? (
        <FormSection title="Account">
          <FormGrid>
            <TextField label="Email" name="email" type="email" autoComplete="email" required value={values.email} on_change={(value) => set('email', value)} error={errors.email} />
          </FormGrid>
          <FormGrid>
            <PasswordField label="Password" name="password" autoComplete="new-password" required show_help value={values.password} on_change={(value) => set('password', value)} error={errors.password} />
            <PasswordField label="Confirm Password" name="confirm_password" autoComplete="new-password" required show_help value={values.confirm_password} on_change={(value) => set('confirm_password', value)} error={errors.confirm_password} />
          </FormGrid>
        </FormSection>
      ) : null}

      <FormSection title="Personal Details">
        <FormGrid>
          {text('first_name', 'First Name', { required: true, autoComplete: 'given-name', maxLength: 60 })}
          {text('middle_name', 'Middle Name', { maxLength: 60 })}
          {text('last_name', 'Last Name', { required: true, autoComplete: 'family-name', maxLength: 60 })}
          <DateField label="Birth Date" name="birth_date" required value={values.birth_date} on_change={(value) => set('birth_date', value)} error={errors.birth_date} max={today_string()} />
          <SelectField label="Sex" name="sex" required value={values.sex} on_change={(value) => set('sex', value)} options={SEX_OPTIONS} error={errors.sex} />
          {text('nationality', 'Nationality', { maxLength: 60 })}
        </FormGrid>
      </FormSection>

      <FormSection title="Contact">
        <FormGrid>
          {text('phone', 'Phone', { required: true, type: 'tel', inputMode: 'tel', autoComplete: 'tel' })}
          {text('address_line', 'Address', { autoComplete: 'street-address', maxLength: 200 })}
          {text('city', 'City', { autoComplete: 'address-level2' })}
          {text('province', 'Province', { autoComplete: 'address-level1' })}
          {text('postal_code', 'Postal Code', { autoComplete: 'postal-code' })}
          {text('country', 'Country', { autoComplete: 'country-name' })}
        </FormGrid>
      </FormSection>

      <FormSection title="Physical And Medical">
        <FormGrid>
          {text('height_cm', 'Height (cm)', { type: 'number', inputMode: 'numeric' })}
          {text('weight_kg', 'Weight (kg)', { type: 'number', inputMode: 'numeric' })}
          <SelectField label="Dominant Hand" name="dominant_hand" value={values.dominant_hand} on_change={(value) => set('dominant_hand', value)} options={HAND_OPTIONS} error={errors.dominant_hand} />
          <SelectField label="Blood Type" name="blood_type" value={values.blood_type} on_change={(value) => set('blood_type', value)} options={BLOOD_OPTIONS} error={errors.blood_type} />
        </FormGrid>
        <TextArea label="Medical Conditions" name="medical_conditions" value={values.medical_conditions} on_change={(value) => set('medical_conditions', value)} error={errors.medical_conditions} maxLength={1000} />
        <TextArea label="Allergies" name="allergies" value={values.allergies} on_change={(value) => set('allergies', value)} error={errors.allergies} rows={2} maxLength={500} />
      </FormSection>

      <FormSection title="Emergency Contact">
        <FormGrid>
          {text('emergency_contact_name', 'Contact Name', { required: true })}
          {text('emergency_contact_relationship', 'Relationship', { required: true })}
          {text('emergency_contact_phone', 'Contact Phone', { required: true, type: 'tel', inputMode: 'tel' })}
        </FormGrid>
      </FormSection>

      {show_guardian ? (
        <FormSection title="Parent Or Guardian">
          <FormGrid>
            {text('guardian_name', 'Guardian Name', { required: age !== null && age < 18 })}
            {text('guardian_phone', 'Guardian Phone', { required: age !== null && age < 18, type: 'tel', inputMode: 'tel' })}
          </FormGrid>
        </FormSection>
      ) : null}

      <FormSection title="School">
        <FormGrid>
          {text('school', 'School', { maxLength: 120 })}
          {text('year_level', 'Year Level', { maxLength: 40 })}
        </FormGrid>
      </FormSection>

      <FormSection title="Sports Profile">
        <FormGrid>
          <SelectField label="Preferred Sport" name="preferred_sport_id" value={values.preferred_sport_id} on_change={(value) => { set('preferred_sport_id', value); set('preferred_position_id', ''); }} options={sport_options} error={errors.preferred_sport_id} />
          <SelectField label="Preferred Position" name="preferred_position_id" value={values.preferred_position_id} on_change={(value) => set('preferred_position_id', value)} options={positions_for(values.preferred_sport_id)} disabled={!values.preferred_sport_id} error={errors.preferred_position_id} />
          {text('preferred_jersey_number', 'Preferred Jersey Number', { type: 'number', inputMode: 'numeric' })}
        </FormGrid>
        <TextArea label="Experience" name="experience" value={values.experience} on_change={(value) => set('experience', value)} error={errors.experience} maxLength={1000} />
        <TextArea label="Achievements" name="achievements" value={values.achievements} on_change={(value) => set('achievements', value)} error={errors.achievements} maxLength={1000} />
      </FormSection>

      {register ? (
        <>
          <CheckField label="I Accept The Player Waiver" checked={values.accept_waiver} on_change={(checked) => set('accept_waiver', checked)} error={errors.accept_waiver} adorn={<IconButton icon="help" label="Read The Waiver" onClick={() => set_waiver_open(true)} />} />
          <Modal open={waiver_open} title="Player Waiver" on_close={() => set_waiver_open(false)} size="sm" footer={<Button variant="primary" onClick={() => set_waiver_open(false)}>Got It</Button>}>
            <p>I confirm that the details I gave are true. I understand that sports carry a risk of injury. I agree to join team activities at my own risk and to follow the rules of the team.</p>
          </Modal>
        </>
      ) : null}

      <FormActions>
        {on_cancel ? <Button onClick={on_cancel} disabled={submitting}>Cancel</Button> : null}
        <Button type="submit" variant="primary" loading={submitting}>{submit_label}</Button>
      </FormActions>
    </form>
  );
}
