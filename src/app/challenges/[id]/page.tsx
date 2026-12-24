"use client";

import { use, useState } from "react";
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
import { ActivitySaved } from "@/components/challenges/activity-saved";
import { InviteFriendsCard } from "@/components/challenges/invite-friends-card";
import { LogActivityForm } from "@/components/challenges/log-activity-form";
import { ZoneLogForm } from "@/components/challenges/zone-log-form";
import { VarietyLogForm } from "@/components/challenges/variety-log-form";
import { ZoneAnalytics } from "@/components/challenges/zone-analytics";
import { ProgressChart } from "@/components/challenges/progress-chart";
import { buildZoneProgressChart } from "@/lib/challenges/progress-chart";
import { VarietyCollection } from "@/components/challenges/variety-collection";
import { VarietyManageCard } from "@/components/challenges/variety-manage-card";
import { ZoneManageCard } from "@/components/challenges/zone-manage-card";
import { ChallengeDetailsCard } from "@/components/challenges/challenge-details-card";
import { LeaveChallengeCard } from "@/components/challenges/leave-challenge-card";
import { DeleteChallengeCard } from "@/components/challenges/delete-challenge-card";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";
import { ChallengeHeader } from "@/components/challenges/challenge-header";

function ChallengeDetail({ challengeId }: { challengeId: string }) {
  const { user, profile } = useAuth();
  const { challenge, loading } = useChallenge(challengeId);
  const members = useMembers(challengeId);
  const activities = useActivities(challengeId);
  const [savedEarned, setSavedEarned] = useState<string | null>(null);

  if (loading || !user) {
    return <ChallengeDetailSkeleton />;
  }

  if (!challenge) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <p className="max-w-xs text-center text-sm text-muted">
          This challenge doesn&apos;t exist, or you haven&apos;t joined it yet.
          Ask someone in it for the invite link.
        </p>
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

      {isMember && status !== "ended" && members.length === 1 && challenge.memberCount <= 1 && (
        <InviteFriendsCard name={challenge.name} token={challenge.inviteToken} />
      )}

      <span role="status" className="sr-only">
        {savedEarned ? `Saved, ${savedEarned}` : ""}
      </span>
      {savedEarned && (
        <ActivitySaved
          challenge={challenge}
          members={members}
          viewerUid={user.uid}
          earned={savedEarned}
          onDismiss={() => setSavedEarned(null)}
        />
      )}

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
                  onSaved={setSavedEarned}
                />
              );
            case "variety": {
              const me = members.find((m) => m.uid === user.uid);
              return me ? (
                <VarietyLogForm challenge={challenge} member={me} onSaved={setSavedEarned} />
              ) : null;
            }
            default:
              return <LogActivityForm challenge={challenge} uid={user.uid} onSaved={setSavedEarned} />;
          }
        })()}

      <Leaderboard
        challenge={challenge}
        members={members}
        currentUid={user.uid}
      />

      {/* No empty charts: these appear with the first logged activity */}
      {challengeScoring(challenge) === "zone" && activities.length > 0 && (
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

      {/* Creator tools last, quietly: editing as text links, then delete */}
      {challenge.createdBy === user.uid && (
        <div className="flex flex-col gap-4 border-t border-line pt-4">
          <ChallengeDetailsCard challenge={challenge} activities={activities} />
          {challengeScoring(challenge) === "zone" && <ZoneManageCard challenge={challenge} />}
          {challengeScoring(challenge) === "variety" && <VarietyManageCard challenge={challenge} />}
          <DeleteChallengeCard challengeId={challenge.id} />
        </div>
      )}

      {isMember && challenge.createdBy !== user.uid && (
        <div className="flex flex-col border-t border-line pt-4">
          <LeaveChallengeCard
            challengeId={challenge.id}
            activityCount={activities.filter((a) => a.uid === user.uid).length}
          />
        </div>
      )}
    </main>
  );
}

export default function ChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <RequireAuth>
      <ChallengeDetail challengeId={id} />
    </RequireAuth>
  );
}
