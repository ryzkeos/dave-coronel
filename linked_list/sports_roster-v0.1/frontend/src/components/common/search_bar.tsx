'use client';

import { useId, type ReactNode } from 'react';
import { Button } from './button';
import { Row } from './row';
import { FormActions } from './form_layout';
import { IconButton } from './icon_button';
import { TextField } from './text_field';

type Props = {
  label: string;
  value: string;
  on_change: (value: string) => void;
  filters_open?: boolean;
  on_toggle_filters?: () => void;
  filter_panel_id?: string;
};

export function SearchBar({ label, value, on_change, filters_open, on_toggle_filters, filter_panel_id }: Props) {
  return (
    <form className="search_bar" role="search" onSubmit={(event) => event.preventDefault()}>
      <TextField label={label} value={value} on_change={on_change} type="search" grow plain name="search" adorn={<IconButton icon="search" label="Search" type="submit" />} />
      {on_toggle_filters ? (
        <div className="search_bar_filter">
          <IconButton icon="filter" label="Filters" onClick={on_toggle_filters} aria-expanded={Boolean(filters_open)} aria-controls={filter_panel_id} />
        </div>
      ) : null}
    </form>
  );
}

export function FilterPanel({ id, open, children, on_apply, on_clear }: { id: string; open: boolean; children: ReactNode; on_apply: () => void; on_clear: () => void }) {
  const fallback_id = useId();
  if (!open) return null;
  return (
    <div className="filter_panel" id={id || fallback_id}>
      <Row justify="between" wrap className="filter_fields">{children}</Row>
      <FormActions>
        <Button onClick={on_clear}>Clear</Button>
        <Button variant="primary" onClick={on_apply}>Apply</Button>
      </FormActions>
    </div>
  );
}
