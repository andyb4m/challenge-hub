"use client";

import type { Challenge, ChallengeMember } from "@/types";
import {
  challengeScoring,
  formatScore,
  formatTotal,
  memberProgress,
  memberScore,
  rankMembersForChallenge,
} from "@/lib/challenges/scoring";
import { DEFAULT_ZONE_CONFIG, hasZoneBonus } from "@/lib/challenges/zone";
import { varietyKinds } from "@/lib/challenges/variety";
import { formatZoneTime } from "@/lib/format";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

function leaderboardBlurb(challenge: Challenge): string {
  switch (challengeScoring(challenge)) {
    case "goal":
      return challenge.goal
        ? `First to ${formatTotal(challenge.goal.value, challenge.goal.unit)}, or furthest along when time runs out`
        : "";
    case "zone": {
      const multiplier = (challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG).bonus.multiplier;
      return `Points from zones, workouts and recovery. ×${multiplier} marks the low-intensity bonus`;
    }
    case "variety":
      return `Most different sports wins, ${varietyKinds(challenge).length} on the list`;
  }
}

function subLine(challenge: Challenge, member: ChallengeMember): string {
  const activities = `${member.activityCount} ${member.activityCount === 1 ? "activity" : "activities"}`;
  if (challengeScoring(challenge) !== "zone") return activities;
  const z = member.zoneMinutes ?? { z2: 0, z3: 0, z4: 0, z5: 0 };
  return `${activities} · ${formatZoneTime(z.z2 + z.z3 + z.z4 + z.z5)} in zones`;
}

/**
 * Rank, name, score and a thin progress bar per member. Grey bars; the
 * current user's row sits on the raised surface with an accent bar and a
 * "You" tag. A teal ×multiplier tag (from the challenge's own zone rules)
 * marks members inside the low-intensity bonus range.
 */
export function Leaderboard({
  challenge,
  members,
  currentUid,
}: {
  challenge: Challenge;
  members: ChallengeMember[];
  currentUid: string;
}) {
  const scoring = challengeScoring(challenge);
  const ranked = rankMembersForChallenge(challenge, members);
  const leaderScore = ranked.length > 0 ? memberScore(challenge, ranked[0]) : 0;
  const zoneConfig = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Leaderboard</CardTitle>
        <CardDescription>{leaderboardBlurb(challenge)}</CardDescription>
      </CardHeader>
      <CardContent>
        {ranked.length === 0 ? (
          <p className="text-sm text-muted">No members yet</p>
        ) : (
          <ol className="-mx-3 flex flex-col">
            {ranked.map((member, index) => {
              const progress = memberProgress(challenge, member, leaderScore);
              const isMe = member.uid === currentUid;
              const bonus = scoring === "zone" && hasZoneBonus(member, zoneConfig);
              return (
                <li
                  key={member.uid}
                  className={cn("flex gap-3 rounded-xl px-3 py-3", isMe && "bg-raised")}
                >
                  <span className="w-5 pt-px text-sm text-muted">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex min-w-0 items-baseline gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            isMe ? "font-semibold text-foreground" : "font-medium text-foreground"
                          )}
                        >
                          {member.displayName}
                        </span>
                        {isMe && <span className="shrink-0 text-xs font-medium text-primary">You</span>}
                        {bonus && (
                          <span className="shrink-0 rounded-md bg-teal/10 px-1.5 py-0.5 text-xs font-medium text-teal">
                            <span className="sr-only">Low-intensity bonus </span>×{zoneConfig.bonus.multiplier}
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-foreground">
                        {formatScore(challenge, member)}
                      </span>
                    </div>
                    <div
                      className="mt-2 h-1 overflow-hidden rounded-full bg-background-secondary"
                      aria-hidden="true"
                    >
                      <div
                        className={cn("h-full rounded-full", isMe ? "bg-primary" : "bg-faint")}
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">{subLine(challenge, member)}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
