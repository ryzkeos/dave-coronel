import { Link } from 'react-router-dom';
import type { Person, Place } from '../api/types';
import { Tag } from '../components/data/badges';
import { CrudPage, type FieldDef } from '../components/data/crud_page';
import type { Column } from '../components/data/data_table';
import { format_datetime, format_minutes, humanize } from '../lib/format';
import { use_meta } from '../state/meta';

interface Household {
  id: number;
  name: string;
  address: string;
  barangay: string;
  member_count: number;
  lat: number | null;
  lng: number | null;
}

interface Visit {
  id: number;
  person_id: number;
  person_name: string;
  place_id: number;
  place_name: string;
  arrived_at: string;
  departed_at: string;
  mask_worn: number;
}

interface Contact {
  id: number;
  person_a_id: number;
  person_b_id: number;
  person_a_name: string;
  person_b_name: string;
  contact_at: string;
  duration_min: number;
  distance: string;
  mask: string;
  setting: string;
  place_name: string | null;
}

export function PeoplePage() {
  const { meta } = use_meta();
  const barangays = meta?.barangays ?? [];
  const fields: FieldDef[] = [
    { name: 'first_name', label: 'First Name', kind: 'text' },
    { name: 'last_name', label: 'Last Name', kind: 'text' },
    { name: 'sex', label: 'Sex', kind: 'select', options: meta?.sexes ?? ['female', 'male'] },
    { name: 'birth_date', label: 'Birth Date', kind: 'date' },
    { name: 'contact_number', label: 'Contact Number', kind: 'text' },
    { name: 'email', label: 'Email', kind: 'text' },
    { name: 'address', label: 'Address', kind: 'text', full: true },
    { name: 'barangay', label: 'Barangay', kind: 'select', options: barangays },
    { name: 'household_id', label: 'Household', kind: 'ref', ref: 'households', nullable: true },
    { name: 'lat', label: 'Latitude', kind: 'number', nullable: true, step: 'any' },
    { name: 'lng', label: 'Longitude', kind: 'number', nullable: true, step: 'any' },
    { name: 'occupation', label: 'Occupation', kind: 'text' },
    { name: 'workplace_id', label: 'Workplace', kind: 'ref', ref: 'places', nullable: true },
    { name: 'vaccine_doses', label: 'Vaccine Doses', kind: 'number', min: 0, max: 6, initial: 0 },
    { name: 'last_vaccine_date', label: 'Last Vaccine Date', kind: 'date', nullable: true },
    { name: 'comorbidities', label: 'Comorbidities', kind: 'text', full: true },
    { name: 'is_healthcare_worker', label: 'Healthcare Worker', kind: 'bool' },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Person>[] = [
    { key: 'full_name', header: 'Name' },
    { key: 'status', header: 'Status', align: 'center', render: (row) => <Tag value={row.status} /> },
    { key: 'age', header: 'Age', align: 'center', plain: true, render: (row) => `${row.age} ${row.sex === 'female' ? 'F' : 'M'}` },
    { key: 'barangay', header: 'Barangay', align: 'center' },
    { key: 'household_name', header: 'Household', align: 'center' },
    { key: 'vaccine_doses', header: 'Doses', align: 'center', plain: true },
    { key: 'contact_count', header: 'Contacts', align: 'center', plain: true },
  ];
  return (
    <CrudPage<Person>
      title="People"
      noun="Person"
      path="/people"
      columns={columns}
      fields={fields}
      min_width="46rem"
      search_label="Search People"
      admin_delete_only
      link={(row) => `/registry/people/${row.id}`}
      filters={[
        { param: 'status', label: 'Status', options: meta?.person_statuses ?? [], all_label: 'All Statuses' },
        { param: 'barangay', label: 'Barangay', options: barangays, all_label: 'All Barangays' },
      ]}
    />
  );
}

export function HouseholdsPage() {
  const { meta } = use_meta();
  const fields: FieldDef[] = [
    { name: 'name', label: 'Household Name', kind: 'text' },
    { name: 'barangay', label: 'Barangay', kind: 'select', options: meta?.barangays ?? [] },
    { name: 'address', label: 'Address', kind: 'text', full: true },
    { name: 'lat', label: 'Latitude', kind: 'number', nullable: true, step: 'any' },
    { name: 'lng', label: 'Longitude', kind: 'number', nullable: true, step: 'any' },
  ];
  const columns: Column<Household>[] = [
    { key: 'name', header: 'Household' },
    { key: 'address', header: 'Address', align: 'left' },
    { key: 'barangay', header: 'Barangay', align: 'center' },
    { key: 'member_count', header: 'Members', align: 'center', plain: true },
  ];
  return <CrudPage<Household> title="Households" noun="Household" path="/households" columns={columns} fields={fields} search_label="Search Households" filters={[{ param: 'barangay', label: 'Barangay', options: meta?.barangays ?? [], all_label: 'All Barangays' }]} />;
}

export function PlacesPage() {
  const { meta } = use_meta();
  const fields: FieldDef[] = [
    { name: 'name', label: 'Place Name', kind: 'text' },
    { name: 'type', label: 'Type', kind: 'select', options: meta?.place_types ?? [] },
    { name: 'address', label: 'Address', kind: 'text', full: true },
    { name: 'barangay', label: 'Barangay', kind: 'select', options: meta?.barangays ?? [] },
    { name: 'ventilation', label: 'Ventilation', kind: 'select', options: meta?.ventilation ?? [], initial: 'fair' },
    { name: 'lat', label: 'Latitude', kind: 'number', step: 'any', initial: 14.7 },
    { name: 'lng', label: 'Longitude', kind: 'number', step: 'any', initial: 120.98 },
    { name: 'capacity', label: 'Capacity', kind: 'number', nullable: true },
    { name: 'is_indoor', label: 'Indoor Place', kind: 'bool', initial: true },
    { name: 'is_closed', label: 'Closed for Cleaning', kind: 'bool' },
    { name: 'closed_reason', label: 'Closure Reason', kind: 'text', full: true },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Place>[] = [
    { key: 'name', header: 'Place' },
    { key: 'type', header: 'Type', align: 'center', render: (row) => humanize(row.type) },
    { key: 'barangay', header: 'Barangay', align: 'center' },
    { key: 'ventilation', header: 'Ventilation', align: 'center', render: (row) => humanize(row.ventilation) },
    { key: 'visit_count', header: 'Visits', align: 'center', plain: true },
    { key: 'is_closed', header: 'Open', align: 'center', render: (row) => (row.is_closed ? <Tag value="high" label="Closed" /> : <Tag value="ok" label="Open" />) },
  ];
  return (
    <CrudPage<Place>
      title="Places"
      noun="Place"
      path="/places"
      columns={columns}
      fields={fields}
      admin_delete_only
      min_width="46rem"
      search_label="Search Places"
      link={(row) => `/registry/places/${row.id}`}
      filters={[
        { param: 'type', label: 'Type', options: meta?.place_types ?? [], all_label: 'All Types' },
        { param: 'barangay', label: 'Barangay', options: meta?.barangays ?? [], all_label: 'All Barangays' },
      ]}
    />
  );
}

export function VisitsPage() {
  const fields: FieldDef[] = [
    { name: 'person_id', label: 'Person', kind: 'ref', ref: 'people' },
    { name: 'place_id', label: 'Place', kind: 'ref', ref: 'places' },
    { name: 'arrived_at', label: 'Arrived', kind: 'datetime', initial: 'now' },
    { name: 'departed_at', label: 'Departed', kind: 'datetime', initial: 'now' },
    { name: 'mask_worn', label: 'Wore a Mask', kind: 'bool' },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Visit>[] = [
    { key: 'person_name', header: 'Person', render: (row) => <Link to={`/registry/people/${row.person_id}`}>{row.person_name}</Link>, plain: true },
    { key: 'place_name', header: 'Place', align: 'center', render: (row) => <Link to={`/registry/places/${row.place_id}`}>{row.place_name}</Link>, plain: true },
    { key: 'arrived_at', header: 'Arrived', align: 'center', render: (row) => format_datetime(row.arrived_at), plain: true },
    { key: 'duration', header: 'Stay', align: 'center', render: (row) => format_minutes((Date.parse(row.departed_at) - Date.parse(row.arrived_at)) / 60000), plain: true },
    { key: 'mask_worn', header: 'Mask', align: 'center', render: (row) => (row.mask_worn ? 'Yes' : 'No'), plain: true },
  ];
  return <CrudPage<Visit> title="Visits" noun="Visit" path="/visits" columns={columns} fields={fields} min_width="44rem" search_label="Search Visits" />;
}

export function ContactsPage() {
  const { meta } = use_meta();
  const fields: FieldDef[] = [
    { name: 'person_a_id', label: 'Person A', kind: 'ref', ref: 'people' },
    { name: 'person_b_id', label: 'Person B', kind: 'ref', ref: 'people' },
    { name: 'contact_at', label: 'Contact Time', kind: 'datetime', initial: 'now' },
    { name: 'duration_min', label: 'Duration (Minutes)', kind: 'number', min: 1, max: 1440, initial: 15 },
    { name: 'distance', label: 'Distance', kind: 'select', options: meta?.distances ?? ['close'], hint: 'Close is under 1 meter.' },
    { name: 'mask', label: 'Masks', kind: 'select', options: meta?.masks ?? ['none'] },
    { name: 'setting', label: 'Setting', kind: 'select', options: meta?.settings ?? ['workplace'] },
    { name: 'place_id', label: 'Place', kind: 'ref', ref: 'places', nullable: true },
    { name: 'notes', label: 'Notes', kind: 'textarea' },
  ];
  const columns: Column<Contact>[] = [
    { key: 'person_a_name', header: 'Person', render: (row) => <Link to={`/registry/people/${row.person_a_id}`}>{row.person_a_name}</Link>, plain: true },
    { key: 'person_b_name', header: 'Met With', align: 'center', render: (row) => <Link to={`/registry/people/${row.person_b_id}`}>{row.person_b_name}</Link>, plain: true },
    { key: 'contact_at', header: 'When', align: 'center', render: (row) => format_datetime(row.contact_at), plain: true },
    { key: 'duration_min', header: 'Duration', align: 'center', render: (row) => format_minutes(row.duration_min), plain: true },
    { key: 'distance', header: 'Distance', align: 'center', render: (row) => humanize(row.distance), plain: true },
    { key: 'mask', header: 'Masks', align: 'center', render: (row) => humanize(row.mask), plain: true },
    { key: 'setting', header: 'Setting', align: 'center', render: (row) => humanize(row.setting), plain: true },
  ];
  return (
    <CrudPage<Contact>
      title="Reported Contacts"
      noun="Contact"
      path="/contacts"
      columns={columns}
      fields={fields}
      min_width="56rem"
      search_label="Search Contacts"
      filters={[{ param: 'setting', label: 'Setting', options: meta?.settings ?? [], all_label: 'All Settings' }]}
    />
  );
}

