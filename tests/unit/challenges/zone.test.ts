import { describe, it, expect } from "vitest";
import {
  bonusHint,
  calendarWeekOf,
  DEFAULT_ZONE_CONFIG,
  displayRatioPercent,
  effectiveZonePoints,
  hasZoneBonus,
  lowIntensityRatio,
  othersUsedInDay,
  recoveryUsedInWeek,
  zoneActivityPoints,
  zoneSplit,
} from "@/lib/challenges/zone";

const config = DEFAULT_ZONE_CONFIG;

describe("zoneActivityPoints", () => {
  it("multiplies minutes per zone (SummerFit multipliers)", () => {
    expect(
      zoneActivityPoints(
        { kind: "zone-training", zones: { z2: 60, z3: 20, z4: 10, z5: 5 } },
        config
      )
    ).toBe(60 * 1.0 + 20 * 0.5 + 10 * 1.5 + 5 * 2.0); // 95
  });

  it("rounds to one decimal", () => {
    expect(
      zoneActivityPoints(
        { kind: "zone-training", zones: { z2: 0, z3: 1.25, z4: 0, z5: 0 } },
        config
      )
    ).toBe(0.6);
  });

  it("scores others by duration tier", () => {
    expect(zoneActivityPoints({ kind: "others", tier: "30" }, config)).toBe(20);
    expect(zoneActivityPoints({ kind: "others", tier: "60" }, config)).toBe(40);
  });

  it("scores recovery flat", () => {
    expect(zoneActivityPoints({ kind: "recovery" }, config)).toBe(30);
  });
});

describe("80/20 bonus", () => {
  it("computes the low-intensity ratio from Z2 + recovery credit vs Z4+Z5", () => {
    // low = 70 + 30×1 = 100, high = 20 + 5 = 25 → 100/125 = 0.8
    const member = {
      zoneMinutes: { z2: 70, z3: 999, z4: 20, z5: 5 }, // z3 must not matter
      recoveryCount: 1,
    };
    expect(lowIntensityRatio(member)).toBeCloseTo(0.8);
    expect(hasZoneBonus(member, config)).toBe(true);
  });

  it("grants no bonus outside the 70–85% band", () => {
    const tooHard = { zoneMinutes: { z2: 10, z3: 0, z4: 45, z5: 45 }, recoveryCount: 0 };
    expect(hasZoneBonus(tooHard, config)).toBe(false); // ratio 0.1

    const tooEasy = { zoneMinutes: { z2: 95, z3: 0, z4: 5, z5: 0 }, recoveryCount: 0 };
    expect(hasZoneBonus(tooEasy, config)).toBe(false); // ratio 0.95
  });

  it("grants no bonus with no zone training at all", () => {
    expect(lowIntensityRatio({ zoneMinutes: undefined, recoveryCount: 0 })).toBeNull();
    expect(hasZoneBonus({ zoneMinutes: undefined, recoveryCount: 0 }, config)).toBe(false);
  });

  it("includes the band edges (70% and 85%)", () => {
    const atLow = { zoneMinutes: { z2: 70, z3: 0, z4: 30, z5: 0 }, recoveryCount: 0 };
    expect(hasZoneBonus(atLow, config)).toBe(true);
    const atHigh = { zoneMinutes: { z2: 85, z3: 0, z4: 15, z5: 0 }, recoveryCount: 0 };
    expect(hasZoneBonus(atHigh, config)).toBe(true);
  });

  describe("displayRatioPercent", () => {
    it("rounds normally inside the band", () => {
      expect(displayRatioPercent(0.754, config)).toBe(75);
    });

    it("rounds down (never up to the boundary) just below the band", () => {
      // 69.6% would normally round to 70 — the same number as the lower
      // bound — which would contradict a red (non-bonus) badge.
      expect(displayRatioPercent(0.696, config)).toBe(69);
    });

    it("rounds up (never down to the boundary) just above the band", () => {
      // 85.4% would normally round to 85 — the same number as the upper
      // bound — which would contradict a red (non-bonus) badge.
      expect(displayRatioPercent(0.854, config)).toBe(86);
    });

    it("never shows a boundary value next to a non-bonus badge", () => {
      for (const ratio of [0.6, 0.65, 0.699, 0.86, 0.9, 0.999]) {
        const pct = displayRatioPercent(ratio, config);
        const bandLow = Math.round(config.bonus.low * 100);
        const bandHigh = Math.round(config.bonus.high * 100);
        expect(pct === bandLow || pct === bandHigh).toBe(false);
      }
    });
  });

  it("multiplies effective points by 1.15 when active", () => {
    const member = {
      totalPoints: 200,
      zoneMinutes: { z2: 80, z3: 0, z4: 20, z5: 0 },
      recoveryCount: 0,
    };
    expect(effectiveZonePoints(member, config)).toBe(230);
  });

  it("leaves points untouched when inactive", () => {
    const member = {
      totalPoints: 200,
      zoneMinutes: { z2: 0, z3: 0, z4: 100, z5: 0 },
      recoveryCount: 0,
    };
    expect(effectiveZonePoints(member, config)).toBe(200);
  });
});

describe("calendarWeekOf", () => {
  it("returns Monday–Sunday of the containing week", () => {
    // 2026-07-02 is a Thursday
    expect(calendarWeekOf("2026-07-02")).toEqual(["2026-06-29", "2026-07-05"]);
  });

  it("handles Monday and Sunday themselves", () => {
    expect(calendarWeekOf("2026-06-29")).toEqual(["2026-06-29", "2026-07-05"]);
    expect(calendarWeekOf("2026-07-05")).toEqual(["2026-06-29", "2026-07-05"]);
  });
});

describe("recoveryUsedInWeek", () => {
  const activities = [
    { uid: "a", zoneKind: "recovery", startDate: "2026-06-30T12:00:00.000Z" },
    { uid: "b", zoneKind: "recovery", startDate: "2026-07-02T12:00:00.000Z" },
    { uid: "a", zoneKind: "zone-training", startDate: "2026-07-02T12:00:00.000Z" },
  ];

  it("blocks a second recovery in the same calendar week", () => {
    expect(recoveryUsedInWeek(activities, "a", "2026-07-03")).toBe(true);
  });

  it("allows recovery in a different week", () => {
    expect(recoveryUsedInWeek(activities, "a", "2026-07-06")).toBe(false);
  });

  it("only counts the member's own recoveries", () => {
    expect(recoveryUsedInWeek(activities, "c", "2026-07-02")).toBe(false);
  });

  it("ignores non-recovery activities", () => {
    const onlyTraining = [activities[2]];
    expect(recoveryUsedInWeek(onlyTraining, "a", "2026-07-02")).toBe(false);
  });
});

describe("othersUsedInDay", () => {
  const activities = [
    { uid: "a", zoneKind: "others", startDate: "2026-07-02T08:00:00.000Z" },
    { uid: "b", zoneKind: "others", startDate: "2026-07-02T09:00:00.000Z" },
    { uid: "a", zoneKind: "zone-training", startDate: "2026-07-02T18:00:00.000Z" },
  ];

  it("blocks a second others entry the same calendar day", () => {
    expect(othersUsedInDay(activities, "a", "2026-07-02")).toBe(true);
  });

  it("allows others on a different day", () => {
    expect(othersUsedInDay(activities, "a", "2026-07-03")).toBe(false);
  });

  it("only counts the member's own others entries", () => {
    expect(othersUsedInDay(activities, "c", "2026-07-02")).toBe(false);
  });

  it("ignores non-others activities", () => {
    const onlyTraining = [activities[2]];
    expect(othersUsedInDay(onlyTraining, "a", "2026-07-02")).toBe(false);
  });
});

describe("zoneSplit", () => {
  const member = (z: [number, number, number, number], recoveryCount = 0) => ({
    zoneMinutes: { z2: z[0], z3: z[1], z4: z[2], z5: z[3] },
    recoveryCount,
  });

  it("splits low (Z2 + recovery credit), mid (Z3) and high (Z4 + Z5)", () => {
    const split = zoneSplit(member([270, 60, 50, 20], 1))!;
    expect(split.minutes).toEqual({ low: 300, mid: 60, high: 70 });
  });

  it("always adds up to exactly 100%", () => {
    // 1/3 each would floor to 33/33/33
    expect(zoneSplit(member([10, 10, 5, 5]))!.percent).toEqual({ low: 34, mid: 33, high: 33 });
    for (const z of [[1, 1, 1, 0], [7, 3, 0, 1], [645, 120, 80, 33]] as const) {
      const p = zoneSplit(member([...z]))!.percent;
      expect(p.low + p.mid + p.high).toBe(100);
    }
  });

  it("is null without any zone time", () => {
    expect(zoneSplit(member([0, 0, 0, 0]))).toBeNull();
    expect(zoneSplit({})).toBeNull();
  });
});

describe("bonusHint", () => {
  const m = (z2: number, z4: number, extra = {}) => ({
    totalPoints: 600,
    zoneMinutes: { z2, z3: 0, z4, z5: 0 },
    recoveryCount: 0,
    ...extra,
  });

  it("asks for hard minutes above the range, easy minutes below it", () => {
    // 340 / (340 + 60) = 0.85, so 340 easy + 50 hard is 10 min short
    expect(bonusHint(m(340, 50), config)).toEqual({ kind: "hard", minutes: 10, gain: 90 });
    // 140 / (140 + 60) = 0.7, so 120 easy + 60 hard is 20 min short
    expect(bonusHint(m(120, 60), config)).toEqual({ kind: "easy", minutes: 20, gain: 90 });
  });

  it("counts recovery as easy time", () => {
    expect(bonusHint(m(280, 50, { recoveryCount: 2 }), config)).toMatchObject({ kind: "hard", minutes: 10 });
  });

  it("is null inside the range and without zone time", () => {
    expect(bonusHint(m(80, 20), config)).toBeNull();
    expect(bonusHint(m(0, 0), config)).toBeNull();
  });

  it("is null when whole minutes would jump over the range", () => {
    // 1 easy minute: one hard minute lands on 50%, below the range
    expect(bonusHint(m(1, 0), config)).toBeNull();
  });

  it("is null when the bonus is worth nothing", () => {
    expect(bonusHint(m(340, 50, { totalPoints: 0 }), config)).toBeNull();
    expect(bonusHint(m(340, 50), { ...config, bonus: { ...config.bonus, multiplier: 1 } })).toBeNull();
  });

  it("really reaches the range whenever it promises to", () => {
    for (let z2 = 0; z2 <= 400; z2 += 7) {
      for (let z4 = 0; z4 <= 200; z4 += 9) {
        const hint = bonusHint(m(z2, z4), config);
        if (!hint) continue;
        const after = hint.kind === "hard" ? m(z2, z4 + hint.minutes) : m(z2 + hint.minutes, z4);
        expect(hasZoneBonus(after, config)).toBe(true);
      }
    }
  });
});
