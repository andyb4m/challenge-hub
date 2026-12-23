"use client";

import Link from "next/link";
import type { Challenge } from "@/types";
import { useMembers } from "@/lib/challenges/hooks";
import {
  challengeTypeLabel,
  daysLeftLabel,
  formatScore,
  localToday,
  memberProgress,
  memberScore,
  rankMembersForChallenge,
  standingLine,
} from "@/lib/challenges/scoring";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { LOG_HASH } from "@/components/challenges/use-log-form";

/**
 * A running challenge on the home screen: your place and score, the gap
 * to the next person, and a shortcut straight into the log form. The
 * whole top part links to the challenge.
 */
export function ActiveChallengeCard({
  challenge,
  viewerUid,
}: {
  challenge: Challenge;
  viewerUid: string;
}) {
  const members = useMembers(challenge.id);
  const ranked = rankMembersForChallenge(challenge, members);
  const myIndex = ranked.findIndex((m) => m.uid === viewerUid);
  const me = myIndex >= 0 ? ranked[myIndex] : null;
  const leaderScore = ranked.length > 0 ? memberScore(challenge, ranked[0]) : 0;
  const href = `/challenges/${challenge.id}`;

  return (
    <div className="rounded-2xl border border-line bg-card">
      <Link
        href={href}
        className="flex flex-col gap-3 rounded-2xl p-5 pb-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold text-foreground">{challenge.name}</h3>
          <p className="text-sm text-muted">
            {challengeTypeLabel(challenge)} · {daysLeftLabel(challenge.endDate, localToday())}
          </p>
        </div>
        {!me ? (
          <div className="flex flex-col gap-3" aria-hidden="true">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-1 w-full" />
          </div>
        ) : (
          <>
            <div className="flex items-end justify-between gap-4">
              <p className="flex items-baseline gap-1.5">
                <span className="sr-only">Your place: </span>
                <span className="text-3xl font-semibold text-foreground">
                  {leaderScore > 0 ? myIndex + 1 : "–"}
                </span>
                <span className="text-sm text-muted">of {ranked.length}</span>
              </p>
              <p className="text-lg font-semibold text-foreground">{formatScore(challenge, me)}</p>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-background-secondary" aria-hidden="true">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${Math.round(memberProgress(challenge, me, leaderScore) * 100)}%` }}
              />
            </div>
          </>
        )}
      </Link>
      <div className="flex min-h-11 items-center justify-between gap-3 px-5 pb-5">
        <p className="min-w-0 text-sm text-muted">{me ? standingLine(challenge, ranked, viewerUid) : ""}</p>
        <Link
          href={`${href}${LOG_HASH}`}
          aria-label={`Log activity in ${challenge.name}`}
          className={buttonVariants({ variant: "outline", size: "sm", className: "shrink-0" })}
        >
          Log activity
        </Link>
      </div>
    </div>
  );
}
