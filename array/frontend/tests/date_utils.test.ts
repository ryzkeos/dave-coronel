import { describe, expect, it } from "vitest";
import { add_months, format_clock, month_grid, parse_iso_date, to_iso_date, weekday_labels } from "../src/shared/utils/date_utils";

describe("date utils", () => {
  it("builds a grid of 6 whole weeks that starts on the chosen weekday", () => {
    const monday = month_grid({ year: 2026, month: 11 }, "monday");
    expect(monday).toHaveLength(42);
    expect(to_iso_date(monday[0]!)).toBe("2026-10-26");
    expect(to_iso_date(monday[41]!)).toBe("2026-12-06");
    const sunday = month_grid({ year: 2026, month: 11 }, "sunday");
    expect(to_iso_date(sunday[0]!)).toBe("2026-11-01");
    expect(weekday_labels("sunday")[0]).toBe("Sun");
    expect(weekday_labels("monday")[0]).toBe("Mon");
  });

  it("keeps a month that starts on the first weekday full", () => {
    // 1 Feb 2027 is a monday
    expect(to_iso_date(month_grid({ year: 2027, month: 2 }, "monday")[0]!)).toBe("2027-02-01");
  });

  it("refuses dates that do not exist", () => {
    expect(parse_iso_date("2099-02-30")).toBeNull();
    expect(parse_iso_date("2099-13-01")).toBeNull();
    expect(parse_iso_date("nope")).toBeNull();
    expect(parse_iso_date("2028-02-29")).toEqual({ year: 2028, month: 2, day: 29 });
  });

  it("moves by months and clamps the day", () => {
    expect(add_months({ year: 2027, month: 1, day: 31 }, 1)).toEqual({ year: 2027, month: 2, day: 28 });
    expect(add_months({ year: 2026, month: 12, day: 15 }, 1)).toEqual({ year: 2027, month: 1, day: 15 });
    expect(add_months({ year: 2026, month: 1, day: 15 }, -1)).toEqual({ year: 2025, month: 12, day: 15 });
  });

  it("shows clock times for people", () => {
    expect(format_clock("00:15")).toBe("12:15 AM");
    expect(format_clock("12:00")).toBe("12:00 PM");
    expect(format_clock("18:30")).toBe("6:30 PM");
    expect(format_clock(null)).toBe("All Day");
  });
});
