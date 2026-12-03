import type { Activity, Challenge, ChallengeMember } from "@/types";
import {
  challengeScoring,
  formatScore,
  memberScore,
  memberTotalInUnit,
  rankMembersForChallenge,
} from "@/lib/challenges/scoring";
import {
  DEFAULT_ZONE_CONFIG,
  displayRatioPercent,
  hasZoneBonus,
  lowIntensityRatio,
  type ZoneMinutes,
} from "@/lib/challenges/zone";
import { kindCountFor, varietyKinds } from "@/lib/challenges/variety";

/**
 * End-of-challenge recap ("story slides" shown once a challenge ends).
 * Everything here is derived from data the challenge page already loads
 * (members + activities), so the recap needs no extra reads or stored
 * fields. Pure functions, so the numbers are unit-tested; the slide copy
 * lives in the component.
 */

type RecapChallenge = Pick<
  Challenge,
  "scoring" | "goal" | "zoneConfig" | "varietyConfig" | "startDate" | "endDate"
>;

export interface MemberRecap {
  uid: string;
  displayName: string;
  /** 1-based, leaderboard order */
  rank: number;
  /**
   * Leaderboard score label, e.g. "1,234 pts", "42.0 km", "7/12". Zone
   * points are rounded to whole points here: the ×bonus makes them
   * fractional, which reads oddly on a celebration slide.
   */
  scoreLabel: string;
  activityCount: number;
  /** Sum of moving time across the member's activities */
  totalMinutes: number;
  /** Distinct calendar days with at least one activity */
  activeDays: number;
  /** Most consecutive active days */
  longestStreak: number;
  /** YYYY-MM-DD of every active day, ascending (for the day-dots strip) */
  activeDates: string[];
  longestActivity: { name: string; minutes: number; date: string } | null;
  distanceKm: number;
  /** zone challenges only */
  zone: {
    minutes: ZoneMinutes;
    /** Whole-number percent, rounded the same way as Training analytics */
    lowIntensityPercent: number | null;
    bonus: boolean;
  } | null;
  /** variety challenges only: labels of the kinds logged at least once */
  kindsCollected: string[] | null;
  /** goal challenges only: total in the goal's unit and the goal value */
  goal: { total: number; target: number } | null;
}

export type HighlightKind =
  | "most-time"
  | "most-consistent"
  | "longest-streak"
  | "longest-session"
  | "most-z2"
  | "most-intense"
  | "most-distance"
  | "most-kinds";

export interface Highlight {
  kind: HighlightKind;
  /** Everyone tied for the top value, in leaderboard order */
  winners: MemberRecap[];
  value: number;
}

export interface ChallengeRecapData {
  challengeDays: number;
  memberCount: number;
  totalActivities: number;
  totalMinutes: number;
  /** Leaderboard order */
  members: MemberRecap[];
  /** The viewer, or null if they're not a member */
  me: MemberRecap | null;
  highlights: Highlight[];
}

const DAY_MS = 86_400_000;

/** Inclusive day count between two YYYY-MM-DD dates. */
export function daysInclusive(startDate: string, endDate: string): number {
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  return Math.max(0, Math.round((end - start) / DAY_MS) + 1);
}

/** Longest run of consecutive dates in an ascending, de-duplicated list. */
export function longestStreak(sortedDates: string[]): number {
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const date of sortedDates) {
    const day = Date.parse(`${date}T00:00:00Z`);
    run = previous !== null && day - previous === DAY_MS ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

function memberRecap(
  challenge: RecapChallenge,
  member: ChallengeMember,
  rank: number,
  activities: Activity[]
): MemberRecap {
  const scoring = challengeScoring(challenge);
  // Same day key as the activity feed (the ISO date part)
  const activeDates = Array.from(
    new Set(activities.map((a) => a.startDate.slice(0, 10)))
  ).sort();

  let longestActivity: MemberRecap["longestActivity"] = null;
  for (const a of activities) {
    if (!longestActivity || a.movingTime / 60 > longestActivity.minutes) {
      longestActivity = {
        name: a.name,
        minutes: a.movingTime / 60,
        date: a.startDate.slice(0, 10),
      };
    }
  }

  let zone: MemberRecap["zone"] = null;
  if (scoring === "zone") {
    const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
    const ratio = lowIntensityRatio(member);
    zone = {
      minutes: member.zoneMinutes ?? { z2: 0, z3: 0, z4: 0, z5: 0 },
      lowIntensityPercent: ratio === null ? null : displayRatioPercent(ratio, config),
      bonus: hasZoneBonus(member, config),
    };
  }

  const kindsCollected =
    scoring === "variety"
      ? varietyKinds(challenge)
          .filter((kind) => kindCountFor(member, kind.id) > 0)
          .map((kind) => kind.label)
      : null;

  const goal =
    scoring === "goal" && challenge.goal
      ? {
          total: memberTotalInUnit(member, challenge.goal.unit),
          target: challenge.goal.value,
        }
      : null;

  return {
    uid: member.uid,
    displayName: member.displayName,
    rank,
    scoreLabel:
      scoring === "zone"
        ? `${Math.round(memberScore(challenge, member)).toLocaleString()} pts`
        : formatScore(challenge, member),
    activityCount: activities.length,
    totalMinutes: activities.reduce((sum, a) => sum + a.movingTime / 60, 0),
    activeDays: activeDates.length,
    longestStreak: longestStreak(activeDates),
    activeDates,
    longestActivity,
    distanceKm: activities.reduce((sum, a) => sum + a.distance, 0) / 1000,
    zone,
    kindsCollected,
    goal,
  };
}

/** Everyone tied for the highest value; null when nobody scored above 0. */
function topBy(
  kind: HighlightKind,
  members: MemberRecap[],
  valueOf: (m: MemberRecap) => number
): Highlight | null {
  const best = Math.max(0, ...members.map(valueOf));
  if (best <= 0) return null;
  // Exact comparison is fine for counts; for summed minutes, treat values
  // within a second as a tie so floating-point noise can't split one.
  const winners = members.filter((m) => best - valueOf(m) < 1 / 60);
  return { kind, winners, value: best };
}

export function buildChallengeRecap(
  challenge: RecapChallenge,
  members: ChallengeMember[],
  activities: Activity[],
  viewerUid: string
): ChallengeRecapData {
  const scoring = challengeScoring(challenge);
  const byUid = new Map<string, Activity[]>();
  for (const a of activities) {
    byUid.set(a.uid, [...(byUid.get(a.uid) ?? []), a]);
  }

  const ranked = rankMembersForChallenge(challenge, members).map((member, index) =>
    memberRecap(challenge, member, index + 1, byUid.get(member.uid) ?? [])
  );

  const candidates: (Highlight | null)[] = [
    topBy("most-time", ranked, (m) => m.totalMinutes),
    topBy("most-consistent", ranked, (m) => m.activeDays),
    topBy("longest-streak", ranked, (m) => m.longestStreak),
    topBy("longest-session", ranked, (m) => m.longestActivity?.minutes ?? 0),
  ];
  if (scoring === "zone") {
    candidates.push(
      topBy("most-z2", ranked, (m) => m.zone?.minutes.z2 ?? 0),
      topBy("most-intense", ranked, (m) => (m.zone ? m.zone.minutes.z4 + m.zone.minutes.z5 : 0))
    );
  }
  if (scoring === "goal") {
    candidates.push(topBy("most-distance", ranked, (m) => m.distanceKm));
  }
  if (scoring === "variety") {
    candidates.push(topBy("most-kinds", ranked, (m) => m.kindsCollected?.length ?? 0));
  }

  const memberUids = new Set(members.map((m) => m.uid));
  // Activities of people who have since left still count toward the
  // challenge-wide totals on the intro slide, same as the activity feed.
  return {
    challengeDays: daysInclusive(challenge.startDate, challenge.endDate),
    memberCount: members.length,
    totalActivities: activities.length,
    totalMinutes: activities.reduce((sum, a) => sum + a.movingTime / 60, 0),
    members: ranked,
    me: memberUids.has(viewerUid)
      ? ranked.find((m) => m.uid === viewerUid) ?? null
      : null,
    highlights: candidates.filter((h): h is Highlight => h !== null),
  };
}

/** "19h 04m", "45m" */
export function formatMinutesLong(minutes: number): string {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}
