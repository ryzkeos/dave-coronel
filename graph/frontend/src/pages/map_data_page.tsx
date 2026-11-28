import { useRef, useState } from 'react';
import { Row } from '../components/ui/row';
import { api, error_message, field_errors } from '../api/client';
import type { MapArea } from '../api/types';
import { use_async } from '../api/use_async';
import { Tag } from '../components/data/badges';
import { DataTable, type Column } from '../components/data/data_table';
import { Button, IconButton } from '../components/ui/button';
import { TextField } from '../components/ui/fields';
import { use_confirm } from '../components/ui/modal';
import { ErrorState, SkeletonRows } from '../components/ui/states';
import { format_date, format_number } from '../lib/format';
import { use_meta } from '../state/meta';
import { use_toast } from '../state/toast';

interface ImportResult {
  added: number;
  skipped: number;
  places_read: number;
  barangays: number;
  roads: { km: number; segments: number };
  area: MapArea;
}

function size_text(bytes: number) {
  return bytes > 1048576 ? `${format_number(bytes / 1048576, 1)} MB` : `${format_number(bytes / 1024, 0)} KB`;
}

function FilePick({ label, hint, file, on_file }: { label: string; hint: string; file: File | null; on_file: (file: File | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="file_pick">
      <div className="file_pick_text">
        <strong>{label}</strong>
        <span className="muted">{file ? `${file.name}, ${size_text(file.size)}` : hint}</span>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        className="visually_hidden"
        tabIndex={-1}
        aria-label={label}
        onChange={(event) => {
          on_file(event.target.files?.[0] ?? null);
          event.target.value = '';
        }}
      />
      <Row justify="between">
        {file ? <IconButton icon="close" label={`Remove ${label}`} onClick={() => on_file(null)} /> : null}
        <Button icon="upload" onClick={() => input.current?.click()}>
          {file ? 'Change File' : 'Choose File'}
        </Button>
      </Row>
    </div>
  );
}

export function MapDataPage() {
  const toast = use_toast();
  const confirm = use_confirm();
  const { reload, meta } = use_meta();
  const areas = use_async(() => api.get<{ items: MapArea[] }>('/map/areas'), []);
  const [name, set_name] = useState('');
  const [places, set_places] = useState<File | null>(null);
  const [roads, set_roads] = useState<File | null>(null);
  const [boundaries, set_boundaries] = useState<File | null>(null);
  const [make_active, set_make_active] = useState(true);
  const [stage, set_stage] = useState<'idle' | 'reading' | 'uploading'>('idle');
  const [error, set_error] = useState('');
  const [name_error, set_name_error] = useState('');
  const [result, set_result] = useState<ImportResult | null>(null);

  const read = async (file: File | null, label: string) => {
    if (!file) return undefined;
    try {
      return JSON.parse(await file.text()) as unknown;
    } catch {
      throw new Error(`${label} is not valid JSON. Export it from Overpass as raw OSM data (JSON).`);
    }
  };

  const submit = async () => {
    set_error('');
    set_name_error('');
    set_result(null);
    if (name.trim().length < 2) {
      set_name_error('Enter an area name.');
      return;
    }
    if (!places && !roads && !boundaries) {
      set_error('Choose at least one file.');
      return;
    }
    try {
      set_stage('reading');
      const body = { name: name.trim(), places: await read(places, 'The places file'), roads: await read(roads, 'The roads file'), boundaries: await read(boundaries, 'The boundaries file'), make_active };
      set_stage('uploading');
      const response = await api.post<ImportResult>('/admin/map/import', body);
      set_result(response);
      toast.success('Map Data Imported');
      areas.reload();
      reload();
      set_places(null);
      set_roads(null);
      set_boundaries(null);
    } catch (failure) {
      const found = field_errors(failure);
      if (found.name) set_name_error(found.name);
      set_error(error_message(failure));
    } finally {
      set_stage('idle');
    }
  };

  const activate = async (area: MapArea) => {
    try {
      await api.patch(`/admin/map/areas/${area.id}/activate`, {});
      toast.success(`${area.name} Is Now Active`);
      areas.reload();
      reload();
    } catch (failure) {
      toast.error(error_message(failure));
    }
  };

  const remove = async (area: MapArea) => {
    const ok = await confirm({ title: `Delete ${area.name}?`, body: 'The roads and boundaries are removed. Imported places with no visits are removed too. Places with visit history stay.', confirm_label: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.del(`/admin/map/areas/${area.id}?remove_places=true`);
      toast.success('Area Deleted');
      areas.reload();
      reload();
    } catch (failure) {
      toast.error(error_message(failure));
    }
  };

  const columns: Column<MapArea>[] = [
    { key: 'name', header: 'Area' },
    { key: 'place_count', header: 'Places', align: 'center', plain: true },
    { key: 'road_km', header: 'Roads', align: 'center', plain: true, render: (row) => (row.has_roads ? `${format_number(row.road_km, 1)} km` : 'None') },
    { key: 'barangays', header: 'Barangays', align: 'center', plain: true, render: (row) => row.barangays.length },
    { key: 'created_at', header: 'Imported', align: 'center', plain: true, render: (row) => format_date(row.created_at) },
    { key: 'is_active', header: 'Status', align: 'center', plain: true, render: (row) => (row.is_active ? <Tag value="ok" label="Active" /> : <Tag value="none" label="Not Active" />) },
    {
      key: 'actions',
      header: 'Actions',
      align: 'actions',
      plain: true,
      render: (row) => (
        <Row justify="center" as="span">
          {row.is_active ? null : (
            <Button small onClick={() => activate(row)}>
              Use This Area
            </Button>
          )}
          <IconButton icon="trash" label={`Delete ${row.name}`} onClick={() => remove(row)} />
        </Row>
      ),
    },
  ];

  const busy = stage !== 'idle';
  return (
    <section className="stack_lg">
      <div className="stack">
        <div className="page_head">
          <h2>Map Data</h2>
        </div>
        <p className="muted">Import OpenStreetMap exports for any area. The active area sets the map center, the barangay list and the road network used for routes.</p>
        {areas.loading && !areas.data ? <SkeletonRows count={2} /> : areas.error && !areas.data ? <ErrorState error={areas.error} on_retry={areas.reload} /> : <DataTable rows={areas.data?.items ?? []} columns={columns} row_key={(row) => row.id} empty_icon="map" empty_title="No Imported Areas" empty_body="The sample data uses built in Valenzuela places. Import your own below." min_width="46rem" />}
        {meta && !meta.area ? <p className="muted">No imported area is active, so the map uses the built in Valenzuela view.</p> : null}
      </div>

      <div className="card stack">
        <h3>Import an Area</h3>
        <p className="muted">Export each file from overpass-turbo.eu as raw OSM data (JSON). Places and roads can be imported at different times. Importing the same area name again adds new places and replaces the roads.</p>
        <TextField label="Area Name" value={name} error={name_error} disabled={busy} onChange={(event) => set_name(event.target.value)} hint="Example: Valenzuela City" />
        <FilePick label="Places" hint="Schools, hospitals, markets, churches and more" file={places} on_file={set_places} />
        <FilePick label="Roads" hint="Highways exported with out geom" file={roads} on_file={set_roads} />
        <FilePick label="Barangay Boundaries" hint="Optional, admin level 10 relations" file={boundaries} on_file={set_boundaries} />
        <label className="check_line">
          <input type="checkbox" checked={make_active} disabled={busy} onChange={(event) => set_make_active(event.target.checked)} /> Use this area after importing
        </label>
        {error ? (
          <p className="form_error" role="alert">
            {error}
          </p>
        ) : null}
        {result ? (
          <p className="state_inline" role="status">
            Added {result.added} places{result.skipped ? `, skipped ${result.skipped} already imported` : ''}, {result.barangays} barangays, {format_number(result.roads.km, 1)} km of roads in {result.roads.segments} segments.
          </p>
        ) : null}
        <Row justify="between">
          <Button variant="primary" icon="upload" loading={busy} onClick={submit}>
            {stage === 'reading' ? 'Reading Files' : stage === 'uploading' ? 'Importing' : 'Import'}
          </Button>
        </Row>
      </div>
    </section>
  );
}
