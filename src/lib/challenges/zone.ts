import type { ChallengeMember, ZoneConfig } from "@/types";

/**
 * Default zone-challenge rules — the SummerFit 2026 model
 * (docs/legacy-summerfit-handoff.md §3). Copied onto each new zone
 * challenge at creation, so tweaking these defaults never rewrites the
 * rules of a running or finished challenge.
 */
export const DEFAULT_ZONE_CONFIG: ZoneConfig = {
  multipliers: { z2: 1.0, z3: 0.5, z4: 1.5, z5: 2.0 },
  othersPoints: { thirtyMin: 20, sixtyMin: 40 },
  recoveryPoints: 30,
  bonus: { low: 0.7, high: 0.85, multiplier: 1.15 },
};

export type ZoneMinutes = { z2: number; z3: number; z4: number; z5: number };

export type OthersTier = "30" | "60";

export type ZoneActivityInput =
  | { kind: "zone-training"; zones: ZoneMinutes }
  | { kind: "others"; tier: OthersTier }
  | { kind: "recovery" };

/** Points a single activity earns (pre-bonus). */
export function zoneActivityPoints(
  input: ZoneActivityInput,
  config: ZoneConfig
): number {
  switch (input.kind) {
    case "zone-training": {
      const { z2, z3, z4, z5 } = input.zones;
      const m = config.multipliers;
      return round1(z2 * m.z2 + z3 * m.z3 + z4 * m.z4 + z5 * m.z5);
    }
    case "others":
      return input.tier === "60"
        ? config.othersPoints.sixtyMin
        : config.othersPoints.thirtyMin;
    case "recovery":
      return config.recoveryPoints;
  }
}

/** Duration in minutes an entry represents (feeds totalDuration). */
export function zoneActivityMinutes(input: ZoneActivityInput): number {
  switch (input.kind) {
    case "zone-training": {
      const { z2, z3, z4, z5 } = input.zones;
      return z2 + z3 + z4 + z5;
    }
    case "others":
      return Number(input.tier);
    case "recovery":
      return 0; // duration isn't tracked for recovery
  }
}

/**
 * The 80/20 bonus (the signature mechanic): low intensity = Z2 minutes
 * plus 30 min credited per recovery activity; high intensity = Z4 + Z5.
 * Z3 and Others are excluded from the ratio. Bonus applies when the low
 * share of (low + high) is within [low, high] of the config.
 */
export function lowIntensityRatio(
  member: Pick<ChallengeMember, "zoneMinutes" | "recoveryCount">
): number | null {
  const zones = member.zoneMinutes ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  const low = zones.z2 + 30 * (member.recoveryCount ?? 0);
  const high = zones.z4 + zones.z5;
  if (low + high === 0) return null;
  return low / (low + high);
}

export interface ZoneSplit {
  /** Minutes: low = Z2 + 30 per recovery activity, mid = Z3, high = Z4 + Z5 */
  minutes: { low: number; mid: number; high: number };
  /** Whole-number shares of the three, always summing to exactly 100 */
  percent: { low: number; mid: number; high: number };
}

/**
 * The zone split bar's numbers: low / mid / high intensity as shares of
 * all three. Unlike lowIntensityRatio (the bonus ratio, which leaves Z3
 * out), this includes mid, so the bar's three labels add up to 100%.
 * Rounded with the largest-remainder method so they never sum to 99 or
 * 101. Null when there is no zone time at all.
 */
export function zoneSplit(
  member: Pick<ChallengeMember, "zoneMinutes" | "recoveryCount">
): ZoneSplit | null {
  const zones = member.zoneMinutes ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  const minutes = {
    low: zones.z2 + 30 * (member.recoveryCount ?? 0),
    mid: zones.z3,
    high: zones.z4 + zones.z5,
  };
  const total = minutes.low + minutes.mid + minutes.high;
  if (total <= 0) return null;

  const keys = ["low", "mid", "high"] as const;
  const exact = keys.map((k) => (minutes[k] / total) * 100);
  const floored = exact.map(Math.floor);
  let leftover = 100 - floored.reduce((a, b) => a + b, 0);
  const byRemainder = keys
    .map((_, i) => i)
    .sort((a, b) => exact[b] - floored[b] - (exact[a] - floored[a]));
  for (const i of byRemainder) {
    if (leftover <= 0) break;
    floored[i] += 1;
    leftover -= 1;
  }
  return {
    minutes,
    percent: { low: floored[0], mid: floored[1], high: floored[2] },
  };
}

export function hasZoneBonus(
  member: Pick<ChallengeMember, "zoneMinutes" | "recoveryCount">,
  config: ZoneConfig
): boolean {
  const ratio = lowIntensityRatio(member);
  return ratio !== null && ratio >= config.bonus.low && ratio <= config.bonus.high;
}

export interface BonusHint {
  /** "hard" = Z4 or Z5 minutes, "easy" = Z2 minutes */
  kind: "hard" | "easy";
  minutes: number;
  /** What the bonus adds to the points the member already has */
  gain: number;
}

/**
 * The shortest way into the bonus range: how many more minutes of only
 * easy or only hard training would bring this member's low-intensity
 * share inside it. Null when they are already in, have no zone time yet,
 * or no such number exists (tiny totals can jump right over a narrow
 * range), so the hint never promises something that wouldn't happen.
 */
export function bonusHint(
  member: Pick<ChallengeMember, "totalPoints" | "zoneMinutes" | "recoveryCount">,
  config: ZoneConfig
): BonusHint | null {
  const ratio = lowIntensityRatio(member);
  if (ratio === null || hasZoneBonus(member, config)) return null;

  const zones = member.zoneMinutes ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  const low = zones.z2 + 30 * (member.recoveryCount ?? 0);
  const high = zones.z4 + zones.z5;
  const { low: from, high: to, multiplier } = config.bonus;

  const kind = ratio > to ? "hard" : "easy";
  const exact =
    kind === "hard" ? (low * (1 - to)) / to - high : (high * from) / (1 - from) - low;
  // The epsilon absorbs float noise: 10.000000001 must not become 11
  const minutes = Math.ceil(exact - 1e-6);
  const gain = Math.round((member.totalPoints ?? 0) * (multiplier - 1));
  if (!Number.isFinite(minutes) || minutes <= 0 || gain <= 0) return null;

  const after = {
    zoneMinutes:
      kind === "hard" ? { ...zones, z4: zones.z4 + minutes } : { ...zones, z2: zones.z2 + minutes },
    recoveryCount: member.recoveryCount,
  };
  return hasZoneBonus(after, config) ? { kind, minutes, gain } : null;
}

/**
 * Ratio as a whole-number percent for display, rounded *away* from the
 * bonus band when outside it (floor below `low`, ceil above `high`).
 * Plain Math.round can land on the boundary value itself (e.g. 85.4% ->
 * "85%"), showing a number that looks in-band right next to a red badge.
 * Inside the band, ordinary rounding is fine — there's no contradiction
 * to create.
 */
export function displayRatioPercent(ratio: number, config: ZoneConfig): number {
  const pct = ratio * 100;
  if (ratio < config.bonus.low) return Math.floor(pct);
  if (ratio > config.bonus.high) return Math.ceil(pct);
  return Math.round(pct);
}

/** Total points with the 80/20 bonus applied — what the leaderboard ranks by. */
export function effectiveZonePoints(
  member: Pick<ChallengeMember, "totalPoints" | "zoneMinutes" | "recoveryCount">,
  config: ZoneConfig
): number {
  const base = member.totalPoints ?? 0;
  return round1(hasZoneBonus(member, config) ? base * config.bonus.multiplier : base);
}

/**
 * Weekly recovery limit: max one recovery activity per calendar week
 * (Mon–Sun), checked against the member's already-loaded activities.
 */
export function recoveryUsedInWeek(
  activities: { uid: string; zoneKind?: string | null; startDate: string }[],
  uid: string,
  date: string // YYYY-MM-DD of the entry being added
): boolean {
  const [weekStart, weekEnd] = calendarWeekOf(date);
  return activities.some((a) => {
    if (a.uid !== uid || a.zoneKind !== "recovery") return false;
    const day = a.startDate.slice(0, 10);
    return day >= weekStart && day <= weekEnd;
  });
}

/**
 * Daily "others" limit: max one per calendar day, same pattern as
 * recoveryUsedInWeek above.
 */
export function othersUsedInDay(
  activities: { uid: string; zoneKind?: string | null; startDate: string }[],
  uid: string,
  date: string // YYYY-MM-DD of the entry being added
): boolean {
  return activities.some((a) => {
    if (a.uid !== uid || a.zoneKind !== "others") return false;
    return a.startDate.slice(0, 10) === date;
  });
}

/** [Monday, Sunday] of the calendar week containing the given date. */
export function calendarWeekOf(date: string): [string, string] {
  const d = new Date(`${date}T12:00:00Z`);
  const weekday = d.getUTCDay(); // 0 = Sunday
  const sinceMonday = (weekday + 6) % 7;
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - sinceMonday);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  return [toDateString(monday), toDateString(sunday)];
}

function toDateString(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
