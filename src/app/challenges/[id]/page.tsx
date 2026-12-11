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
import { DeleteChallengeCard } from "@/components/challenges/delete-challenge-card";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";
import { ChallengeHeader } from "@/components/challenges/challenge-header";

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
        <p className="text-sm text-muted">Challenge not found</p>
        <Link
          href="/challenges"
          className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
        >
          Back to your challenges
        </Link>
      </div>
    );
  }

  const status = challengeStatus(challenge, localToday());
  const isMember = (profile?.challengeIds ?? []).includes(challenge.id);

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
      <ChallengeHeader
        challenge={challenge}
        members={members}
        activities={activities}
        viewerUid={user.uid}
        isMember={isMember}
      />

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
          <ZoneAnalytics challenge={challenge} members={members} currentUid={user.uid} />
          <ProgressChart
            data={buildZoneProgressChart(activities, members)}
            currentUid={user.uid}
            bonusMultiplier={(challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG).bonus.multiplier}
          />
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
        </>
      )}

      <ActivityFeed
        activities={activities}
        members={members}
        currentUid={user.uid}
      />

      {/* Creator tools last, quietly: rule editing as a text link, then delete */}
      {challenge.createdBy === user.uid && (
        <div className="flex flex-col gap-4 border-t border-line pt-4">
          {challengeScoring(challenge) === "zone" && <ZoneManageCard challenge={challenge} />}
          {challengeScoring(challenge) === "variety" && <VarietyManageCard challenge={challenge} />}
          <DeleteChallengeCard challengeId={challenge.id} />
        </div>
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
