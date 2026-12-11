"use client";

import Link from "next/link";
import type { Challenge, ChallengeMember } from "@/types";
import { useMembers } from "@/lib/challenges/hooks";
import {
  challengeScoring,
  challengeTypeLabel,
  formatGoal,
  formatScore,
  memberProgress,
  memberScore,
  rankMembersForChallenge,
} from "@/lib/challenges/scoring";
import { DEFAULT_ZONE_CONFIG, hasZoneBonus, zoneSplit } from "@/lib/challenges/zone";
import { formatDateRange } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ZoneSplitBar } from "@/components/challenges/zone-split-bar";

/**
 * Home screen: the most recently finished challenge at a glance — your
 * place and score, your zone split (or goal / variety progress), and the
 * winner, with a way into the recap. Reads that challenge's members
 * (one extra listener on the home screen).
 */
export function LastFinishedCard({ challenge, viewerUid }: { challenge: Challenge; viewerUid: string }) {
  const members = useMembers(challenge.id);
  return <LastFinishedView challenge={challenge} members={members} viewerUid={viewerUid} />;
}

/** Presentational half: members in, card out (an empty list shows a skeleton). */
export function LastFinishedView({
  challenge,
  members,
  viewerUid,
}: {
  challenge: Challenge;
  members: ChallengeMember[];
  viewerUid: string;
}) {
  const ranked = rankMembersForChallenge(challenge, members);
  const myIndex = ranked.findIndex((m) => m.uid === viewerUid);
  const me = myIndex >= 0 ? ranked[myIndex] : null;
  const winner = ranked[0];
  const scoring = challengeScoring(challenge);
  const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
  const split = me && scoring === "zone" ? zoneSplit(me) : null;
  const memberCount = members.length || challenge.memberCount;

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <Link
            href={`/challenges/${challenge.id}`}
            className="self-start text-base font-semibold text-foreground hover:underline"
          >
            {challenge.name}
          </Link>
          <p className="text-sm text-muted">
            {formatDateRange(challenge.startDate, challenge.endDate)} · {memberCount}{" "}
            {memberCount === 1 ? "member" : "members"} · {challengeTypeLabel(challenge)}
          </p>
        </div>

        {members.length === 0 ? (
          <div className="flex flex-col gap-3" aria-hidden="true">
            <Skeleton className="h-9 w-24" />
            <Skeleton className="h-2 w-full" />
          </div>
        ) : (
          <>
            {me && (
              <div className="flex items-end justify-between gap-4">
                <p className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold text-foreground">{myIndex + 1}</span>
                  <span className="text-sm text-muted">of {ranked.length}</span>
                  <span className="sr-only">place</span>
                </p>
                <p className="text-lg font-semibold text-foreground">{formatScore(challenge, me)}</p>
              </div>
            )}

            {split && <ZoneSplitBar split={split} />}
            {me && scoring === "zone" && hasZoneBonus(me, config) && (
              <p className="text-sm font-medium text-teal">Bonus ×{config.bonus.multiplier} earned</p>
            )}
            {me && scoring !== "zone" && (
              <ProgressLine
                value={memberProgress(challenge, me, winner ? memberScore(challenge, winner) : 0)}
                caption={
                  scoring === "goal" && challenge.goal
                    ? `of the ${formatGoal(challenge.goal)} goal`
                    : "of the sports on the list"
                }
              />
            )}

            <div className="flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
              {winner && (
                <p className="min-w-0 text-muted">
                  Winner <span className="font-medium text-foreground">{winner.displayName}</span> ·{" "}
                  {formatScore(challenge, winner)}
                </p>
              )}
              <Link
                href={`/challenges/${challenge.id}#recap`}
                className="shrink-0 font-medium text-primary hover:underline"
              >
                See recap
              </Link>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ProgressLine({ value, caption }: { value: number; caption: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex flex-col gap-2">
      <span className="h-2 overflow-hidden rounded-full bg-background-secondary" aria-hidden="true">
        <span className="block h-full rounded-full bg-muted" style={{ width: `${pct}%` }} />
      </span>
      <p className="text-xs text-muted">
        {pct}% {caption}
      </p>
    </div>
  );
}
