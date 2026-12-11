import { describe, it, expect } from "vitest";
import { formatDateRange, formatDayShort, formatOrdinal, formatZoneTime } from "@/lib/format";

describe("formatZoneTime", () => {
  it("writes hours and minutes out, never a bare 'm'", () => {
    expect(formatZoneTime(645)).toBe("10 h 45 min");
    expect(formatZoneTime(45)).toBe("45 min");
    expect(formatZoneTime(120)).toBe("2 h");
  });

  it("rounds to whole minutes and never goes negative", () => {
    expect(formatZoneTime(59.6)).toBe("1 h");
    expect(formatZoneTime(0.4)).toBe("0 min");
    expect(formatZoneTime(-3)).toBe("0 min");
  });
});

describe("formatDayShort", () => {
  it("reads the date part of a date or an ISO timestamp", () => {
    expect(formatDayShort("2026-11-23")).toBe("23 Nov");
    expect(formatDayShort("2026-01-05T23:30:00Z")).toBe("5 Jan");
  });
});

describe("formatDateRange", () => {
  it("omits the year within one year", () => {
    expect(formatDateRange("2026-10-01", "2026-11-30")).toBe("1 Oct – 30 Nov");
  });

  it("shows both years when the range crosses one", () => {
    expect(formatDateRange("2026-12-28", "2027-01-03")).toBe("28 Dec 2026 – 3 Jan 2027");
  });
});

describe("formatOrdinal", () => {
  it("handles st / nd / rd / th, including the teens", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 112].map(formatOrdinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st", "112th",
    ]);
  });
});
