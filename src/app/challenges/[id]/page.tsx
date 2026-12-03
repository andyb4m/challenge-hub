"use client";

import Link from "next/link";
import { RequireAuth } from "@/components/auth/require-auth";
import { ChallengeDetailSkeleton } from "@/components/challenges/challenge-detail-skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import {
  useActivities,
  useChallenge,
  useMembers,
} from "@/lib/challenges/hooks";
import {
  challengeScoring,
  challengeStatus,
  challengeSummary,
  localToday,
} from "@/lib/challenges/scoring";
import { Leaderboard } from "@/components/challenges/leaderboard";
import { ActivityFeed } from "@/components/challenges/activity-feed";
import { LogActivityForm } from "@/components/challenges/log-activity-form";
import { ZoneLogForm } from "@/components/challenges/zone-log-form";
import { VarietyLogForm } from "@/components/challenges/variety-log-form";
import { ZoneAnalytics } from "@/components/challenges/zone-analytics";
import { ProgressChart } from "@/components/challenges/progress-chart";
import { buildZoneProgressChart } from "@/lib/challenges/progress-chart";
import { VarietyCollection } from "@/components/challenges/variety-collection";
import { VarietyManageCard } from "@/components/challenges/variety-manage-card";
import { ZoneManageCard } from "@/components/challenges/zone-manage-card";
import { InviteLinkButton } from "@/components/challenges/invite-link-button";
import { DeleteChallengeCard } from "@/components/challenges/delete-challenge-card";
import { ChallengeRecapLauncher } from "@/components/challenges/challenge-recap";

function ChallengeDetail({ challengeId }: { challengeId: string }) {
  const { user, profile } = useAuth();
  const { challenge, loading } = useChallenge(challengeId);
  const members = useMembers(challengeId);
  const activities = useActivities(challengeId);

  if (loading || !user) {
    return <ChallengeDetailSkeleton />;
  }

  if (!challenge) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted">Challenge not found.</p>
        <Link
          href="/challenges"
          className="text-sm font-medium text-primary-light hover:underline"
        >
          Back to your challenges
        </Link>
      </div>
    );
  }

  const status = challengeStatus(challenge, localToday());
  const isMember = (profile?.challengeIds ?? []).includes(challenge.id);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 p-4 py-8">
      <header className="flex flex-col gap-2">
        <Link
          href="/challenges"
          className="flex items-center gap-1 text-sm text-muted hover:text-foreground"
        >
          ← Challenges
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold text-foreground">
            {challenge.name}
          </h1>
          {isMember && <InviteLinkButton token={challenge.inviteToken} />}
        </div>
        <p className="text-sm text-muted">
          {challengeSummary(challenge)} · {challenge.startDate} →{" "}
          {challenge.endDate}
        </p>
        {challenge.description && (
          <p className="text-sm text-muted">{challenge.description}</p>
        )}
        {status === "ended" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-success/30 bg-success/10 px-4 py-3">
            <p className="text-sm font-medium text-success">
              Challenge completed! <span aria-hidden="true">🏁</span> Check out the final ranking below.
            </p>
            {isMember && (
              <ChallengeRecapLauncher
                challenge={challenge}
                members={members}
                activities={activities}
                viewerUid={user.uid}
              />
            )}
          </div>
        )}
        {status === "upcoming" && (
          <p className="rounded-md border border-info/30 bg-info/10 px-4 py-3 text-sm font-medium text-info">
            Starts {challenge.startDate} — get your shoes ready.
          </p>
        )}
      </header>

      {isMember &&
        status === "active" &&
        (() => {
          switch (challengeScoring(challenge)) {
            case "zone":
              return (
                <ZoneLogForm
                  challenge={challenge}
                  uid={user.uid}
                  activities={activities}
                />
              );
            case "variety": {
              const me = members.find((m) => m.uid === user.uid);
              return me ? (
                <VarietyLogForm challenge={challenge} member={me} />
              ) : null;
            }
            default:
              return <LogActivityForm challenge={challenge} uid={user.uid} />;
          }
        })()}

      <Leaderboard
        challenge={challenge}
        members={members}
        currentUid={user.uid}
      />

      {challengeScoring(challenge) === "zone" && (
        <>
          <ZoneAnalytics challenge={challenge} members={members} />
          <ProgressChart data={buildZoneProgressChart(activities, members)} />
          {challenge.createdBy === user.uid && (
            <ZoneManageCard challenge={challenge} />
          )}
        </>
      )}

      {challengeScoring(challenge) === "variety" && (
        <>
          {(() => {
            const me = members.find((m) => m.uid === user.uid);
            return me ? (
              <VarietyCollection challenge={challenge} member={me} />
            ) : null;
          })()}
          {challenge.createdBy === user.uid && (
            <VarietyManageCard challenge={challenge} />
          )}
        </>
      )}

      <ActivityFeed
        activities={activities}
        members={members}
        currentUid={user.uid}
      />

      {challenge.createdBy === user.uid && (
        <DeleteChallengeCard challengeId={challenge.id} />
      )}
    </main>
  );
}

export default function ChallengePage({
  params,
}: {
  params: { id: string };
}) {
  return (
    <RequireAuth>
      <ChallengeDetail challengeId={params.id} />
    </RequireAuth>
  );
}
