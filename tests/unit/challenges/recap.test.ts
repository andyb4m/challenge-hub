import { describe, it, expect } from "vitest";
import type { Activity, Challenge, ChallengeMember } from "@/types";
import {
  buildChallengeRecap,
  daysInclusive,
  formatMinutesLong,
  longestStreak,
} from "@/lib/challenges/recap";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";

function member(overrides: Partial<ChallengeMember>): ChallengeMember {
  return {
    uid: "u",
    displayName: "User",
    photoURL: null,
    joinedAt: "2026-05-01T00:00:00Z",
    totalDistance: 0,
    totalDuration: 0,
    activityCount: 0,
    ...overrides,
  };
}

function activity(overrides: Partial<Activity>): Activity {
  return {
    id: Math.random().toString(36).slice(2),
    challengeId: "c1",
    uid: "u",
    source: "manual",
    stravaActivityId: null,
    name: "Run",
    sportType: null,
    distance: 0,
    movingTime: 1800,
    elapsedTime: 1800,
    startDate: "2026-05-01T07:00:00Z",
    polyline: null,
    syncedAt: "2026-05-01T08:00:00Z",
    ...overrides,
  };
}

const zoneChallenge = {
  scoring: "zone",
  goal: null,
  zoneConfig: DEFAULT_ZONE_CONFIG,
  varietyConfig: null,
  startDate: "2026-05-01",
  endDate: "2026-06-30",
} as unknown as Challenge;

describe("daysInclusive", () => {
  it("counts both the start and the end day", () => {
    expect(daysInclusive("2026-05-01", "2026-06-30")).toBe(61);
    expect(daysInclusive("2026-05-01", "2026-05-01")).toBe(1);
  });
});

describe("longestStreak", () => {
  it("finds the longest run of consecutive days", () => {
    expect(
      longestStreak(["2026-05-01", "2026-05-02", "2026-05-04", "2026-05-05", "2026-05-06"])
    ).toBe(3);
  });

  it("handles month boundaries and empty input", () => {
    expect(longestStreak(["2026-05-31", "2026-06-01"])).toBe(2);
    expect(longestStreak([])).toBe(0);
  });
});

describe("formatMinutesLong", () => {
  it("formats hours with zero-padded minutes, or minutes alone", () => {
    expect(formatMinutesLong(1144)).toBe("19h 04m");
    expect(formatMinutesLong(45)).toBe("45m");
    expect(formatMinutesLong(59.6)).toBe("1h 00m");
  });
});

describe("buildChallengeRecap", () => {
  const caro = member({
    uid: "caro",
    displayName: "Caro",
    totalPoints: 900,
    zoneMinutes: { z2: 300, z3: 20, z4: 60, z5: 10 },
  });
  const andy = member({
    uid: "andy",
    displayName: "Andy",
    totalPoints: 500,
    zoneMinutes: { z2: 100, z3: 10, z4: 10, z5: 0 },
  });
  const activities = [
    activity({ uid: "caro", name: "Long run", movingTime: 5400, startDate: "2026-06-13T06:00:00Z" }),
    activity({ uid: "caro", movingTime: 3600, startDate: "2026-06-14T06:00:00Z" }),
    activity({ uid: "andy", movingTime: 1800, startDate: "2026-05-01T06:00:00Z" }),
    activity({ uid: "andy", movingTime: 1800, startDate: "2026-05-02T06:00:00Z" }),
    activity({ uid: "andy", movingTime: 1800, startDate: "2026-05-03T06:00:00Z" }),
    // Two on the same day count as one active day
    activity({ uid: "andy", movingTime: 600, startDate: "2026-05-03T18:00:00Z" }),
  ];

  const recap = buildChallengeRecap(zoneChallenge, [andy, caro], activities, "andy");

  it("rounds zone points in the score label (the bonus makes them fractional)", () => {
    // Caro: 900 raw points, 81% low intensity -> in band -> ×1.15 = 1035
    expect(recap.members[0].scoreLabel).toBe("1,035 pts");
    // Andy: 100 / (100 + 10) = 91% -> outside the band -> no bonus
    expect(recap.me?.scoreLabel).toBe("500 pts");
  });

  it("ranks members in leaderboard order and finds the viewer", () => {
    expect(recap.members.map((m) => m.uid)).toEqual(["caro", "andy"]);
    expect(recap.me?.uid).toBe("andy");
    expect(recap.me?.rank).toBe(2);
  });

  it("computes the viewer's own stats", () => {
    const me = recap.me!;
    expect(me.activityCount).toBe(4);
    expect(me.totalMinutes).toBe(100);
    expect(me.activeDays).toBe(3);
    expect(me.longestStreak).toBe(3);
    expect(me.longestActivity).toEqual({ name: "Run", minutes: 30, date: "2026-05-01" });
  });

  it("reports zone minutes and the low-intensity share for zone challenges", () => {
    const caroRecap = recap.members[0];
    expect(caroRecap.zone?.minutes.z2).toBe(300);
    expect(caroRecap.zone?.lowIntensityPercent).toBe(81); // 300 / (300 + 70)
    expect(caroRecap.zone?.bonus).toBe(true);
    expect(caroRecap.kindsCollected).toBeNull();
    expect(caroRecap.goal).toBeNull();
  });

  it("picks highlight winners, including zone-only ones", () => {
    const byKind = Object.fromEntries(recap.highlights.map((h) => [h.kind, h]));
    expect(byKind["most-time"].winners.map((m) => m.uid)).toEqual(["caro"]);
    expect(byKind["most-consistent"].winners.map((m) => m.uid)).toEqual(["andy"]);
    expect(byKind["longest-streak"].value).toBe(3);
    expect(byKind["longest-session"].value).toBe(90);
    expect(byKind["most-z2"].winners[0].uid).toBe("caro");
    expect(byKind["most-intense"].value).toBe(70);
    expect(byKind["most-distance"]).toBeUndefined();
  });

  it("lists every member tied for a highlight", () => {
    const tied = buildChallengeRecap(
      zoneChallenge,
      [andy, caro],
      [
        activity({ uid: "andy", startDate: "2026-05-01T06:00:00Z" }),
        activity({ uid: "caro", startDate: "2026-05-01T06:00:00Z" }),
      ],
      "andy"
    );
    const consistent = tied.highlights.find((h) => h.kind === "most-consistent")!;
    expect(consistent.winners.map((m) => m.uid)).toEqual(["caro", "andy"]);
  });

  it("skips highlights nobody scored in, and handles a viewer with no activities", () => {
    const empty = buildChallengeRecap(zoneChallenge, [andy, caro], [], "andy");
    expect(empty.highlights.map((h) => h.kind)).toEqual(["most-z2", "most-intense"]);
    expect(empty.me?.activityCount).toBe(0);
    expect(empty.me?.longestActivity).toBeNull();
  });

  it("returns no personal recap for a non-member", () => {
    expect(buildChallengeRecap(zoneChallenge, [andy, caro], activities, "stranger").me).toBeNull();
  });

  it("computes intro totals across the whole challenge", () => {
    expect(recap.challengeDays).toBe(61);
    expect(recap.memberCount).toBe(2);
    expect(recap.totalActivities).toBe(6);
    expect(recap.totalMinutes).toBe(250);
  });

  it("adds a distance highlight and goal totals for goal challenges", () => {
    const goalChallenge = {
      ...zoneChallenge,
      scoring: "goal",
      zoneConfig: null,
      goal: { value: 100, unit: "distance_km" },
    } as unknown as Challenge;
    const runner = member({ uid: "andy", displayName: "Andy", totalDistance: 42_195 });
    const result = buildChallengeRecap(
      goalChallenge,
      [runner],
      [activity({ uid: "andy", distance: 42_195 })],
      "andy"
    );
    expect(result.me?.goal).toEqual({ total: 42.195, target: 100 });
    expect(result.highlights.find((h) => h.kind === "most-distance")?.value).toBeCloseTo(42.195);
  });

  it("lists collected kinds for variety challenges", () => {
    const varietyChallenge = {
      ...zoneChallenge,
      scoring: "variety",
      zoneConfig: null,
      varietyConfig: {
        kinds: [
          { id: "run", label: "Running", maxCount: 1 },
          { id: "swim", label: "Swimming", maxCount: 1 },
        ],
      },
    } as unknown as Challenge;
    const collector = member({ uid: "andy", displayName: "Andy", kindCounts: { run: 2 } });
    const result = buildChallengeRecap(varietyChallenge, [collector], [], "andy");
    expect(result.me?.kindsCollected).toEqual(["Running"]);
    expect(result.highlights.find((h) => h.kind === "most-kinds")?.value).toBe(1);
  });
});
