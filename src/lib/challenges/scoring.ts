import type {
  Challenge,
  ChallengeGoal,
  ChallengeGoalUnit,
  ChallengeMember,
  ChallengeScoring,
} from "@/types";
import { DEFAULT_ZONE_CONFIG, effectiveZonePoints } from "@/lib/challenges/zone";
import {
  varietyKinds,
  varietyMaxScore,
  varietyScore,
} from "@/lib/challenges/variety";

/** The challenge fields the scoring dispatchers need. */
type ScoringFields = Pick<
  Challenge,
  "scoring" | "goal" | "zoneConfig" | "varietyConfig"
>;

/**
 * Docs created before zone/variety challenges existed have no scoring
 * field — they are all goal challenges.
 */
export function challengeScoring(
  challenge: Pick<Challenge, "scoring">
): ChallengeScoring {
  return challenge.scoring ?? "goal";
}

/**
 * A member's score for ANY challenge kind — the single source of truth
 * for leaderboard order.
 */
export function memberScore(
  challenge: ScoringFields,
  member: ChallengeMember
): number {
  switch (challengeScoring(challenge)) {
    case "goal":
      return memberTotalInUnit(member, challenge.goal?.unit ?? "count");
    case "zone":
      return effectiveZonePoints(member, challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG);
    case "variety":
      return varietyScore(member, varietyKinds(challenge));
  }
}

/** Leaderboard order for any challenge kind: highest score first. */
export function rankMembersForChallenge(
  challenge: ScoringFields,
  members: ChallengeMember[]
): ChallengeMember[] {
  return [...members].sort(
    (a, b) => memberScore(challenge, b) - memberScore(challenge, a)
  );
}

/**
 * Progress fraction [0, 1] for the member's bar. Goal challenges measure
 * against the goal; variety against the full catalog; zone against the
 * current leader (relative — there is no fixed points target).
 */
export function memberProgress(
  challenge: ScoringFields,
  member: ChallengeMember,
  leaderScore: number
): number {
  const score = memberScore(challenge, member);
  switch (challengeScoring(challenge)) {
    case "goal":
      return challenge.goal ? goalProgress(member, challenge.goal) : 0;
    case "zone":
      return leaderScore > 0 ? Math.min(score / leaderScore, 1) : 0;
    case "variety": {
      const max = varietyMaxScore(varietyKinds(challenge));
      return max > 0 ? Math.min(score / max, 1) : 0;
    }
  }
}

/** Right-hand score label on a leaderboard row. */
export function formatScore(
  challenge: ScoringFields,
  member: ChallengeMember
): string {
  const score = memberScore(challenge, member);
  switch (challengeScoring(challenge)) {
    case "goal":
      return formatTotal(score, challenge.goal?.unit ?? "count");
    case "zone":
      return `${score.toLocaleString()} pts`;
    case "variety":
      return `${score}/${varietyMaxScore(varietyKinds(challenge))}`;
  }
}

const METRES_PER_KM = 1000;
const METRES_PER_MILE = 1609.344;

/**
 * A member's total in the challenge goal's unit. This single function decides
 * both leaderboard order and goal progress, so the two can never disagree.
 */
export function memberTotalInUnit(
  member: Pick<
    ChallengeMember,
    "totalDistance" | "totalDuration" | "activityCount"
  >,
  unit: ChallengeGoalUnit
): number {
  switch (unit) {
    case "distance_km":
      return member.totalDistance / METRES_PER_KM;
    case "distance_miles":
      return member.totalDistance / METRES_PER_MILE;
    case "duration_minutes":
      return member.totalDuration / 60;
    case "count":
      return member.activityCount;
  }
}

/** Leaderboard order: highest total in the goal's unit first. */
export function rankMembers(
  members: ChallengeMember[],
  unit: ChallengeGoalUnit
): ChallengeMember[] {
  return [...members].sort(
    (a, b) => memberTotalInUnit(b, unit) - memberTotalInUnit(a, unit)
  );
}

/** Fraction of the goal reached, clamped to [0, 1] for progress bars. */
export function goalProgress(
  member: ChallengeMember,
  goal: ChallengeGoal
): number {
  if (goal.value <= 0) return 0;
  return Math.min(memberTotalInUnit(member, goal.unit) / goal.value, 1);
}

export function formatTotal(value: number, unit: ChallengeGoalUnit): string {
  switch (unit) {
    case "distance_km":
      return `${(Math.round(value * 10) / 10).toLocaleString()} km`;
    case "distance_miles":
      return `${(Math.round(value * 10) / 10).toLocaleString()} mi`;
    case "duration_minutes": {
      const totalMinutes = Math.round(value);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
    }
    case "count":
      return `${Math.round(value)} ${Math.round(value) === 1 ? "activity" : "activities"}`;
  }
}

export function formatGoal(goal: ChallengeGoal): string {
  return formatTotal(goal.value, goal.unit);
}

/**
 * Short type label for meta lines: "Zone points", "Run · 100 km",
 * "Variety · 12 sports". No zone numbers here: those come from the
 * challenge's zoneConfig wherever they're shown.
 */
export function challengeTypeLabel(
  challenge: Pick<Challenge, "scoring" | "sportType" | "goal" | "varietyConfig">
): string {
  switch (challengeScoring(challenge)) {
    case "goal": {
      const sport = challenge.sportType ?? "Goal";
      return challenge.goal ? `${sport} · ${formatGoal(challenge.goal)}` : sport;
    }
    case "zone":
      return "Zone points";
    case "variety":
      return `Variety · ${varietyKinds(challenge).length} sports`;
  }
}

/** One-line description of what kind of challenge this is. */
export function challengeSummary(
  challenge: Pick<Challenge, "scoring" | "sportType" | "goal" | "varietyConfig">
): string {
  switch (challengeScoring(challenge)) {
    case "goal":
      return `${challenge.sportType ?? "Sport"} · Goal: ${
        challenge.goal ? formatGoal(challenge.goal) : "—"
      }`;
    case "zone":
      return "Points challenge · HR zones, workouts and recovery, plus a low-intensity bonus";
    case "variety":
      return `Variety challenge · most different sports (${varietyKinds(challenge).length} kinds)`;
  }
}

export type ChallengeStatus = "upcoming" | "active" | "ended";

export function challengeStatus(
  challenge: Pick<Challenge, "startDate" | "endDate">,
  today: string // YYYY-MM-DD
): ChallengeStatus {
  if (today < challenge.startDate) return "upcoming";
  if (today > challenge.endDate) return "ended";
  return "active";
}

/** Today as YYYY-MM-DD in the user's local timezone. */
export function localToday(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Splits the user's challenges for the hub: active/upcoming ones (things
 * still worth looking at) and ended ones (history), each sorted by start
 * date, most recent first.
 */
export function splitChallengesForHub<
  T extends Pick<Challenge, "startDate" | "endDate">,
>(challenges: T[], today: string): { current: T[]; past: T[] } {
  const sorted = [...challenges].sort((a, b) =>
    a.startDate < b.startDate ? 1 : a.startDate > b.startDate ? -1 : 0
  );
  const current: T[] = [];
  const past: T[] = [];
  for (const challenge of sorted) {
    (challengeStatus(challenge, today) === "ended" ? past : current).push(
      challenge
    );
  }
  return { current, past };
}

export interface ActivityDayGroup<T> {
  date: string;
  activities: T[];
}

/**
 * Groups already newest-first-sorted activities by calendar day (the date
 * portion of `startDate`, same UTC-string slicing used for display
 * elsewhere), for a schedule/calendar-style activity view. Relies on the
 * input already being sorted so same-day entries are adjacent.
 */
export function groupActivitiesByDate<T extends { startDate: string }>(
  activities: T[]
): ActivityDayGroup<T>[] {
  const groups: ActivityDayGroup<T>[] = [];
  for (const activity of activities) {
    const date = activity.startDate.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last?.date === date) {
      last.activities.push(activity);
    } else {
      groups.push({ date, activities: [activity] });
    }
  }
  return groups;
}

/**
 * Sorts activities newest-first: by startDate, then syncedAt (the real log
 * timestamp) to break ties. Manual entries are date-only (startDate pinned
 * to noon UTC on the chosen day — see buildManualActivity), so same-day
 * entries tie on startDate alone and need syncedAt to order correctly.
 */
export function sortByRecency<T extends { startDate: string; syncedAt: string }>(
  activities: T[]
): T[] {
  return [...activities].sort((a, b) => {
    if (a.startDate !== b.startDate) {
      return a.startDate < b.startDate ? 1 : -1;
    }
    return a.syncedAt < b.syncedAt ? 1 : -1;
  });
}

/**
 * Where a ranked member stands against the next one up: "129 pts behind
 * Eleana", "Level with Eleana", "In the lead", or "Nobody has logged yet"
 * while every score is zero. `ranked` is rankMembersForChallenge's output.
 */
export function standingLine(
  challenge: ScoringFields,
  ranked: ChallengeMember[],
  uid: string
): string {
  const index = ranked.findIndex((m) => m.uid === uid);
  if (index < 0) return "";
  if (memberScore(challenge, ranked[0]) <= 0) return "Nobody has logged yet";

  const mine = memberScore(challenge, ranked[index]);
  if (index === 0) {
    const next = ranked[1];
    return next && memberScore(challenge, next) === mine
      ? `Level with ${next.displayName}`
      : "In the lead";
  }
  const above = ranked[index - 1];
  const gap = roundToShown(challenge, memberScore(challenge, above) - mine);
  // Also covers a gap too small to show ("0 km behind" reads as a bug)
  if (gap === 0) return `Level with ${above.displayName}`;
  return `${formatGap(challenge, gap)} behind ${above.displayName}`;
}

/** A score rounded the way it is displayed: 0.1 for km, miles and points, else whole. */
function roundToShown(challenge: ScoringFields, value: number): number {
  const unit = challenge.goal?.unit;
  const tenths =
    challengeScoring(challenge) === "zone" ||
    (challengeScoring(challenge) === "goal" && (unit === "distance_km" || unit === "distance_miles"));
  return tenths ? Math.round(value * 10) / 10 : Math.round(value);
}

function formatGap(challenge: ScoringFields, gap: number): string {
  switch (challengeScoring(challenge)) {
    case "goal":
      return formatTotal(gap, challenge.goal?.unit ?? "count");
    case "zone":
      return `${gap.toLocaleString()} pts`;
    case "variety":
      return `${gap} ${gap === 1 ? "sport" : "sports"}`;
  }
}

/** "13 days left", counting today and the end date; "Last day" on the end date. */
export function daysLeftLabel(endDate: string, today: string): string {
  const days = Math.round((Date.parse(endDate) - Date.parse(today)) / 86_400_000) + 1;
  return days <= 1 ? "Last day" : `${days} days left`;
}
