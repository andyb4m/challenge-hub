"use client";

import Link from "next/link";
import { RequireAuth } from "@/components/auth/require-auth";
import { ActiveChallengeCard } from "@/components/challenges/active-challenge-card";
import { ChallengeCard } from "@/components/challenges/challenge-card";
import { ChallengeListSkeleton } from "@/components/challenges/challenge-list-skeleton";
import { HubHeader } from "@/components/challenges/hub-header";
import { LastFinishedCard } from "@/components/challenges/last-finished-card";
import {
  RecentActivityCard,
  groupByChallenge,
} from "@/components/challenges/recent-activity-card";
import { useAuth } from "@/lib/auth/auth-context";
import { useMyChallenges, useMyOverview } from "@/lib/challenges/hooks";
import { challengeStatus, localToday, splitChallengesForHub } from "@/lib/challenges/scoring";

function ChallengesContent() {
  const { profile } = useAuth();
  const { challenges, isLoading } = useMyChallenges();
  const overview = useMyOverview(challenges);
  const { current, past } = splitChallengesForHub(challenges, localToday());
  // "Last finished" = latest end date (the past list is ordered by start)
  const lastFinished = past.reduce<(typeof past)[number] | null>(
    (latest, c) => (!latest || c.endDate > latest.endDate ? c : latest),
    null
  );
  const recentGroups = groupByChallenge(overview.recentActivities);
  const singleGroupName = recentGroups.length === 1 ? recentGroups[0].challengeName : null;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-6">
      {profile && <HubHeader profile={profile} />}

      <section className="flex flex-col gap-3">
        <h1 className="text-xl font-semibold text-foreground">Challenges</h1>
        {isLoading ? (
          <ChallengeListSkeleton />
        ) : current.length === 0 ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4 text-sm">
            <span className="text-muted">No active challenge</span>
            <Link href="/challenges/new" className="font-medium text-primary hover:underline">
              Start one
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {current.map((challenge) =>
              profile && challengeStatus(challenge, localToday()) === "active" ? (
                <ActiveChallengeCard
                  key={challenge.id}
                  challenge={challenge}
                  viewerUid={profile.uid}
                />
              ) : (
                <ChallengeCard key={challenge.id} challenge={challenge} />
              )
            )}
          </div>
        )}
      </section>

      {lastFinished && profile && (
        <section className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground">Last finished</h2>
            <Link href="/challenges/past" className="text-sm text-muted hover:text-foreground">
              All past ({past.length})
            </Link>
          </div>
          <LastFinishedCard challenge={lastFinished} viewerUid={profile.uid} />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            Recent activity
            {singleGroupName && <span className="font-normal text-muted"> · {singleGroupName}</span>}
          </h2>
          <Link href="/activity" className="shrink-0 text-sm text-muted hover:text-foreground">
            See all
          </Link>
        </div>
        <RecentActivityCard activities={overview.recentActivities} labelSingleGroup={false} />
      </section>
    </main>
  );
}

export default function ChallengesPage() {
  return (
    <RequireAuth>
      <ChallengesContent />
    </RequireAuth>
  );
}
