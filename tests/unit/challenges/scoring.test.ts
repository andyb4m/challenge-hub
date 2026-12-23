import { describe, it, expect } from "vitest";
import type { ChallengeMember } from "@/types";
import {
  challengeScoring,
  challengeTypeLabel,
  challengeStatus,
  daysLeftLabel,
  formatScore,
  formatTotal,
  goalProgress,
  groupActivitiesByDate,
  sortByRecency,
  memberProgress,
  memberScore,
  memberTotalInUnit,
  rankMembers,
  rankMembersForChallenge,
  splitChallengesForHub,
  standingLine,
} from "@/lib/challenges/scoring";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";
import { VARIETY_KINDS } from "@/lib/challenges/variety";

function member(overrides: Partial<ChallengeMember>): ChallengeMember {
  return {
    uid: "u",
    displayName: "User",
    photoURL: null,
    joinedAt: "2026-07-01T00:00:00Z",
    totalDistance: 0,
    totalDuration: 0,
    activityCount: 0,
    ...overrides,
  };
}

describe("memberTotalInUnit", () => {
  const m = member({ totalDistance: 16093.44, totalDuration: 5400, activityCount: 3 });

  it("converts metres to km", () => {
    expect(memberTotalInUnit(m, "distance_km")).toBeCloseTo(16.09344);
  });

  it("converts metres to miles", () => {
    expect(memberTotalInUnit(m, "distance_miles")).toBeCloseTo(10);
  });

  it("converts seconds to minutes", () => {
    expect(memberTotalInUnit(m, "duration_minutes")).toBe(90);
  });

  it("uses activity count for count goals", () => {
    expect(memberTotalInUnit(m, "count")).toBe(3);
  });
});

describe("rankMembers", () => {
  const alice = member({ uid: "a", totalDistance: 75000, totalDuration: 10000, activityCount: 2 });
  const bob = member({ uid: "b", totalDistance: 50000, totalDuration: 30000, activityCount: 9 });
  const charlie = member({ uid: "c", totalDistance: 60000, totalDuration: 20000, activityCount: 5 });
  const members = [bob, alice, charlie];

  it("ranks by distance for distance goals", () => {
    expect(rankMembers(members, "distance_km").map((m) => m.uid)).toEqual(["a", "c", "b"]);
  });

  it("ranks by duration for duration goals", () => {
    expect(rankMembers(members, "duration_minutes").map((m) => m.uid)).toEqual(["b", "c", "a"]);
  });

  it("ranks by activity count for count goals", () => {
    expect(rankMembers(members, "count").map((m) => m.uid)).toEqual(["b", "c", "a"]);
  });

  it("does not mutate the original array", () => {
    const original = [...members];
    rankMembers(members, "distance_km");
    expect(members).toEqual(original);
  });

  it("handles an empty leaderboard", () => {
    expect(rankMembers([], "count")).toEqual([]);
  });
});

describe("goalProgress", () => {
  it("reports fraction of a distance goal", () => {
    const m = member({ totalDistance: 50000 });
    expect(goalProgress(m, { value: 100, unit: "distance_km" })).toBeCloseTo(0.5);
  });

  it("clamps at 1 when the goal is exceeded", () => {
    const m = member({ activityCount: 25 });
    expect(goalProgress(m, { value: 20, unit: "count" })).toBe(1);
  });

  it("returns 0 for a non-positive goal value", () => {
    expect(goalProgress(member({}), { value: 0, unit: "count" })).toBe(0);
  });
});

describe("memberScore / rankMembersForChallenge across challenge kinds", () => {
  const goalChallenge = {
    scoring: "goal" as const,
    goal: { value: 100, unit: "distance_km" as const },
    zoneConfig: null,
  };
  const zoneChallenge = {
    scoring: "zone" as const,
    goal: null,
    zoneConfig: DEFAULT_ZONE_CONFIG,
  };
  const varietyChallenge = {
    scoring: "variety" as const,
    goal: null,
    zoneConfig: null,
    varietyConfig: {
      kinds: [
        { id: "gym", label: "🏋️ Gym", maxCount: 2 },
        { id: "yoga", label: "🧘 Yoga", maxCount: 1 },
        { id: "sup", label: "🛶 SUP", maxCount: 1 },
      ],
    },
  };

  it("treats docs without a scoring field as goal challenges", () => {
    expect(challengeScoring({ scoring: undefined })).toBe("goal");
  });

  it("scores goal members by their total in the goal unit", () => {
    const m = member({ totalDistance: 42000 });
    expect(memberScore(goalChallenge, m)).toBeCloseTo(42);
    expect(formatScore(goalChallenge, m)).toBe("42 km");
  });

  it("scores zone members by effective points including the bonus", () => {
    const m = member({
      totalPoints: 100,
      zoneMinutes: { z2: 80, z3: 0, z4: 20, z5: 0 },
      recoveryCount: 0,
    });
    expect(memberScore(zoneChallenge, m)).toBe(115); // ×1.15 bonus
    expect(formatScore(zoneChallenge, m)).toBe("115 pts");
  });

  it("scores variety members by clamped per-kind counts", () => {
    // gym counts 2 of 3 logged (max 2), sup counts 1 → 3 of a possible 4
    const m = member({ kindCounts: { gym: 3, sup: 1 } });
    expect(memberScore(varietyChallenge, m)).toBe(3);
    expect(formatScore(varietyChallenge, m)).toBe("3/4");
  });

  it("ranks zone members with the bonus applied", () => {
    const bonusMember = member({
      uid: "bonus",
      totalPoints: 100,
      zoneMinutes: { z2: 80, z3: 0, z4: 20, z5: 0 },
      recoveryCount: 0,
    }); // effective 115
    const rawMember = member({
      uid: "raw",
      totalPoints: 110,
      zoneMinutes: { z2: 0, z3: 0, z4: 100, z5: 0 },
      recoveryCount: 0,
    }); // effective 110
    const ranked = rankMembersForChallenge(zoneChallenge, [rawMember, bonusMember]);
    expect(ranked.map((m) => m.uid)).toEqual(["bonus", "raw"]);
  });

  it("measures zone progress relative to the leader", () => {
    const m = member({ totalPoints: 50, zoneMinutes: { z2: 0, z3: 0, z4: 50, z5: 0 } });
    expect(memberProgress(zoneChallenge, m, 200)).toBeCloseTo(0.25);
  });

  it("measures variety progress against the config's max score", () => {
    const m = member({ kindCounts: { gym: 1, yoga: 1 } });
    expect(memberProgress(varietyChallenge, m, 99)).toBeCloseTo(2 / 4);
  });

  it("falls back to the default catalog for variety docs without a config", () => {
    const legacyChallenge = { ...varietyChallenge, varietyConfig: null };
    const m = member({ kindCounts: { gym: 1 } });
    expect(memberScore(legacyChallenge, m)).toBe(1);
    expect(formatScore(legacyChallenge, m)).toBe(`1/${VARIETY_KINDS.length}`);
  });
});

describe("challengeStatus", () => {
  const window = { startDate: "2026-07-01", endDate: "2026-07-31" };

  it("is upcoming before the start date", () => {
    expect(challengeStatus(window, "2026-06-30")).toBe("upcoming");
  });

  it("is active from start to end date inclusive", () => {
    expect(challengeStatus(window, "2026-07-01")).toBe("active");
    expect(challengeStatus(window, "2026-07-31")).toBe("active");
  });

  it("is ended after the end date", () => {
    expect(challengeStatus(window, "2026-08-01")).toBe("ended");
  });
});

describe("splitChallengesForHub", () => {
  const today = "2026-08-15";
  const c = (id: string, startDate: string, endDate: string) => ({
    id,
    startDate,
    endDate,
  });

  it("separates ended challenges into past, everything else into current", () => {
    const challenges = [
      c("ended", "2026-07-01", "2026-07-31"),
      c("active", "2026-08-01", "2026-08-31"),
      c("upcoming", "2026-09-01", "2026-09-30"),
    ];
    const { current, past } = splitChallengesForHub(challenges, today);
    expect(current.map((x) => x.id)).toEqual(["upcoming", "active"]);
    expect(past.map((x) => x.id)).toEqual(["ended"]);
  });

  it("sorts each group by start date, most recent first", () => {
    const challenges = [
      c("older-ended", "2026-06-01", "2026-06-30"),
      c("newer-ended", "2026-07-01", "2026-07-31"),
    ];
    const { past } = splitChallengesForHub(challenges, today);
    expect(past.map((x) => x.id)).toEqual(["newer-ended", "older-ended"]);
  });

  it("returns empty arrays for no challenges", () => {
    expect(splitChallengesForHub([], today)).toEqual({
      current: [],
      past: [],
    });
  });
});

describe("formatTotal", () => {
  it("formats km to one decimal", () => {
    expect(formatTotal(16.09344, "distance_km")).toBe("16.1 km");
  });

  it("formats durations as hours and minutes", () => {
    expect(formatTotal(90, "duration_minutes")).toBe("1h 30m");
    expect(formatTotal(45, "duration_minutes")).toBe("45m");
  });

  it("pluralises counts", () => {
    expect(formatTotal(1, "count")).toBe("1 activity");
    expect(formatTotal(12, "count")).toBe("12 activities");
  });
});

describe("groupActivitiesByDate", () => {
  function activity(id: string, startDate: string) {
    return { id, startDate };
  }

  it("groups consecutive same-day activities together", () => {
    const groups = groupActivitiesByDate([
      activity("a", "2026-09-15T08:00:00.000Z"),
      activity("b", "2026-09-15T18:30:00.000Z"),
      activity("c", "2026-09-14T09:00:00.000Z"),
    ]);
    expect(groups).toEqual([
      { date: "2026-09-15", activities: [activity("a", "2026-09-15T08:00:00.000Z"), activity("b", "2026-09-15T18:30:00.000Z")] },
      { date: "2026-09-14", activities: [activity("c", "2026-09-14T09:00:00.000Z")] },
    ]);
  });

  it("returns an empty array for no activities", () => {
    expect(groupActivitiesByDate([])).toEqual([]);
  });

  it("does not merge non-adjacent entries on the same date", () => {
    const groups = groupActivitiesByDate([
      activity("a", "2026-09-15T08:00:00.000Z"),
      activity("b", "2026-09-14T08:00:00.000Z"),
      activity("c", "2026-09-15T09:00:00.000Z"),
    ]);
    expect(groups.map((g) => g.date)).toEqual(["2026-09-15", "2026-09-14", "2026-09-15"]);
  });
});

describe("sortByRecency", () => {
  function activity(id: string, startDate: string, syncedAt: string) {
    return { id, startDate, syncedAt };
  }

  it("sorts by startDate, newest first", () => {
    const sorted = sortByRecency([
      activity("old", "2026-09-10T12:00:00.000Z", "2026-09-10T08:00:00.000Z"),
      activity("new", "2026-09-15T12:00:00.000Z", "2026-09-15T08:00:00.000Z"),
    ]);
    expect(sorted.map((a) => a.id)).toEqual(["new", "old"]);
  });

  it("breaks a same-day startDate tie with syncedAt — the real root cause of the reported bug", () => {
    // Two manual entries logged the same day both get startDate pinned to
    // noon UTC (buildManualActivity) — identical startDate, so only
    // syncedAt (the actual log time) can tell which was logged last.
    const sorted = sortByRecency([
      activity("logged-first", "2026-10-04T12:00:00.000Z", "2026-10-04T08:00:00.000Z"),
      activity("logged-last", "2026-10-04T12:00:00.000Z", "2026-10-04T18:00:00.000Z"),
    ]);
    expect(sorted.map((a) => a.id)).toEqual(["logged-last", "logged-first"]);
  });

  it("does not mutate the input array", () => {
    const input = [
      activity("a", "2026-09-10T12:00:00.000Z", "2026-09-10T08:00:00.000Z"),
      activity("b", "2026-09-15T12:00:00.000Z", "2026-09-15T08:00:00.000Z"),
    ];
    const original = [...input];
    sortByRecency(input);
    expect(input).toEqual(original);
  });
});

describe("challengeTypeLabel", () => {
  it("labels each type without zone numbers", () => {
    expect(challengeTypeLabel({ scoring: "zone" } as never)).toBe("Zone points");
    expect(
      challengeTypeLabel({ scoring: "goal", sportType: "Run", goal: { value: 100, unit: "distance_km" } } as never)
    ).toBe("Run · 100 km");
    expect(
      challengeTypeLabel({
        scoring: "variety",
        varietyConfig: { kinds: [{ id: "a", label: "A", maxCount: 1 }, { id: "b", label: "B", maxCount: 1 }] },
      } as never)
    ).toBe("Variety · 2 sports");
  });
});

describe("standingLine", () => {
  const zone = { scoring: "zone" as const, goal: null, zoneConfig: DEFAULT_ZONE_CONFIG, varietyConfig: null };
  const run = { ...zone, scoring: "goal" as const, goal: { value: 100, unit: "distance_km" as const } };
  const p = (uid: string, totalPoints: number) => member({ uid, displayName: uid, totalPoints });

  it("names the next person up and the gap", () => {
    const ranked = [p("Eleana", 713), p("Andy", 584.5)];
    expect(standingLine(zone, ranked, "Andy")).toBe("128.5 pts behind Eleana");
    expect(standingLine(zone, ranked, "Eleana")).toBe("In the lead");
  });

  it("uses the goal's unit", () => {
    const ranked = [
      member({ uid: "a", displayName: "Jakob", totalDistance: 54000 }),
      member({ uid: "b", totalDistance: 42000 }),
    ];
    expect(standingLine(run, ranked, "b")).toBe("12 km behind Jakob");
  });

  it("says level for ties and for gaps too small to show", () => {
    expect(standingLine(zone, [p("A", 10), p("B", 10)], "B")).toBe("Level with A");
    expect(standingLine(zone, [p("A", 10), p("B", 10)], "A")).toBe("Level with B");
    const close = [
      member({ uid: "a", displayName: "A", totalDistance: 5010 }),
      member({ uid: "b", totalDistance: 5000 }),
    ];
    expect(standingLine(run, close, "b")).toBe("Level with A");
  });

  it("shows gaps below one in any browser language (German writes 0,5)", () => {
    const original = Number.prototype.toLocaleString;
    Number.prototype.toLocaleString = function () {
      return original.call(this, "de-DE");
    };
    try {
      const near = [
        member({ uid: "a", displayName: "A", totalDistance: 5500 }),
        member({ uid: "b", totalDistance: 5000 }),
      ];
      expect(standingLine(run, near, "b")).toBe("0,5 km behind A");
    } finally {
      Number.prototype.toLocaleString = original;
    }
  });

  it("doesn't call anyone the leader before the first activity", () => {
    expect(standingLine(zone, [p("A", 0), p("B", 0)], "A")).toBe("Nobody has logged yet");
    expect(standingLine(zone, [p("A", 0)], "stranger")).toBe("");
  });
});

describe("daysLeftLabel", () => {
  it("counts today and the end date", () => {
    expect(daysLeftLabel("2026-12-31", "2026-12-19")).toBe("13 days left");
    expect(daysLeftLabel("2026-12-31", "2026-12-30")).toBe("2 days left");
    expect(daysLeftLabel("2026-12-31", "2026-12-31")).toBe("Last day");
  });
});
