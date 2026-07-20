import { describe, expect, it } from "vitest";
import { lastFullMonthWindow, rangeDays } from "../src/lib/dates.js";

describe("rangeDays", () => {
  it("counts days between date-only strings", () => {
    expect(rangeDays("2026-06-01", "2026-07-01")).toBe(30);
  });

  it("handles mixed date and date-time forms consistently", () => {
    expect(rangeDays("2026-06-01", "2026-06-03T12:00")).toBe(2.5);
  });

  it("is negative for reversed ranges", () => {
    expect(rangeDays("2026-07-01", "2026-06-01")).toBeLessThan(0);
  });
});

describe("lastFullMonthWindow", () => {
  it("returns the month before the endDate month", () => {
    expect(lastFullMonthWindow("2026-07-20 13:49:37.007")).toEqual({
      start: "2026-06-01",
      end: "2026-07-01",
    });
  });

  it("rolls over the year in January", () => {
    expect(lastFullMonthWindow("2026-01-05 00:00")).toEqual({
      start: "2025-12-01",
      end: "2026-01-01",
    });
  });

  it("returns undefined for garbage", () => {
    expect(lastFullMonthWindow("not a date")).toBeUndefined();
  });
});
