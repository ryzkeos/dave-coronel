import { useEffect, useRef, type KeyboardEvent } from "react";
import { IconButton } from "../common/button";
import { Row } from "../common/row";
import { Icon } from "../common/icon";
import {
  MONTH_NAMES,
  add_days,
  add_months,
  format_long_date,
  month_grid,
  parse_iso_date,
  to_iso_date,
  today_iso,
  weekday_labels,
  type MonthView,
} from "../../shared/utils/date_utils";
import type { Task, WeekStart } from "../../types/api_types";

interface MonthCalendarProps {
  view: MonthView;
  on_view_change: (view: MonthView) => void;
  /** the selected date "YYYY-MM-DD", or null when none is selected */
  selected: string | null;
  on_select: (date: string) => void;
  week_start: WeekStart;
  /** every task shown in the grid, any date */
  tasks: Task[];
  loading?: boolean;
}

/**
 * a month of dates. a date shows how many tasks it holds. it is one grid with one tab stop:
 * arrow keys move the selection, Page Up and Page Down change the month, Home and End jump
 * to the start and end of the week.
 */
export function MonthCalendar({ view, on_view_change, selected, on_select, week_start, tasks, loading = false }: MonthCalendarProps) {
  const grid = useRef<HTMLDivElement>(null);
  const move_focus = useRef(false);
  const today = today_iso();
  const cells = month_grid(view, week_start);

  const counts = new Map<string, { total: number; open: number }>();
  for (const task of tasks) {
    const entry = counts.get(task.task_date) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (!task.done) entry.open += 1;
    counts.set(task.task_date, entry);
  }

  // after a key press moved the selection, the new cell gets the keyboard focus
  useEffect(() => {
    if (!move_focus.current) return;
    move_focus.current = false;
    grid.current?.querySelector<HTMLElement>('[data-tab="true"]')?.focus();
  }, [selected, view.month, view.year]);

  // the one tab stop is the selected date, or the first of the month, or today
  const in_view = (iso: string) => {
    const date = parse_iso_date(iso);
    return date !== null && date.year === view.year && date.month === view.month;
  };
  const tab_stop = selected && in_view(selected) ? selected : in_view(today) ? today : to_iso_date({ ...view, day: 1 });

  const go_month = (offset: number) => on_view_change(add_months({ ...view, day: 1 }, offset));

  const on_key = (event: KeyboardEvent) => {
    const current = parse_iso_date(selected ?? tab_stop);
    if (!current) return;
    const week_index = cells.findIndex((cell) => to_iso_date(cell) === to_iso_date(current)) % 7;
    const moves: Record<string, () => ReturnType<typeof add_days>> = {
      ArrowLeft: () => add_days(current, -1),
      ArrowRight: () => add_days(current, 1),
      ArrowUp: () => add_days(current, -7),
      ArrowDown: () => add_days(current, 7),
      Home: () => add_days(current, -(week_index < 0 ? 0 : week_index)),
      End: () => add_days(current, 6 - (week_index < 0 ? 0 : week_index)),
      PageUp: () => add_months(current, -1),
      PageDown: () => add_months(current, 1),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    move_focus.current = true;
    on_select(to_iso_date(move()));
  };

  return (
    <section className="month_calendar card" aria-label="Calendar">
      <div className="month_head">
        <h2 aria-live="polite">
          {MONTH_NAMES[view.month - 1]} {view.year}
        </h2>
        <Row justify="between" className="month_controls">
          <button type="button" className="btn btn_secondary month_today" aria-label="Go to Today" onClick={() => on_select(today)}>
            <Icon name="calendar" size={18} className="month_today_icon" />
            <span className="month_today_text">Today</span>
          </button>
          <IconButton label="Previous Month" onClick={() => go_month(-1)}>
            <Icon name="chevron_left" />
          </IconButton>
          <IconButton label="Next Month" onClick={() => go_month(1)}>
            <Icon name="chevron_right" />
          </IconButton>
        </Row>
      </div>
      <div className="month_grid" role="grid" aria-label={`${MONTH_NAMES[view.month - 1]} ${view.year}`} aria-busy={loading || undefined} ref={grid} onKeyDown={on_key}>
        <div className="month_row" role="row">
          {weekday_labels(week_start).map((name) => (
            <span key={name} className="month_weekday" role="columnheader">
              {name}
            </span>
          ))}
        </div>
        {Array.from({ length: 6 }, (_, week) => (
          <div key={week} className="month_row" role="row">
            {cells.slice(week * 7, week * 7 + 7).map((cell) => {
              const iso = to_iso_date(cell);
              const count = counts.get(iso);
              const is_selected = iso === selected;
              const outside = cell.month !== view.month;
              const label = `${format_long_date(iso)}${count ? `, ${count.total} ${count.total === 1 ? "Task" : "Tasks"}` : ""}`;
              return (
                <span key={iso} role="gridcell" aria-selected={is_selected}>
                  <button
                    type="button"
                    className={`month_day${is_selected ? " month_day_selected" : ""}${iso === today ? " month_day_today" : ""}${outside ? " month_day_outside" : ""}`}
                    tabIndex={iso === tab_stop ? 0 : -1}
                    data-tab={iso === tab_stop ? "true" : undefined}
                    aria-label={label}
                    aria-current={iso === today ? "date" : undefined}
                    onClick={() => on_select(iso)}
                  >
                    <span className="month_day_number">{cell.day}</span>
                    {count ? (
                      <span className={`month_day_count${count.open === 0 ? " month_day_count_done" : ""}`} aria-hidden="true">
                        {count.total}
                      </span>
                    ) : null}
                  </button>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
