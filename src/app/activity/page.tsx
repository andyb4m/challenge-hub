"use client";

import { RequireAuth } from "@/components/auth/require-auth";
import { ActivitySchedule } from "@/components/challenges/activity-schedule";
import { ActivityListSkeleton } from "@/components/challenges/activity-list-skeleton";
import { useMyActivities, useMyChallenges } from "@/lib/challenges/hooks";

function ActivityContent() {
  const { challenges, isLoading: loadingChallenges } = useMyChallenges();
  const { activities, isLoading: loadingActivities } =
    useMyActivities(challenges);

  const loading = loadingChallenges || loadingActivities;

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-6">
      <h1 className="text-xl font-semibold text-foreground">Activity</h1>
      {loading ? (
        <ActivityListSkeleton />
      ) : (
        <ActivitySchedule activities={activities} />
      )}
    </main>
  );
}

export default function ActivityPage() {
  return (
    <RequireAuth>
      <ActivityContent />
    </RequireAuth>
  );
}
