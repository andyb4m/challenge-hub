"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { leaveChallenge } from "@/lib/challenges/service";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** For members who didn't create the challenge: a quiet link, then a confirm step. */
export function LeaveChallengeCard({
  challengeId,
  activityCount,
}: {
  challengeId: string;
  /** How many of the user's own activities leaving deletes */
  activityCount: number;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!confirming) {
    return (
      <button
        type="button"
        className="inline-flex min-h-11 items-center self-start rounded text-sm text-muted underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => setConfirming(true)}
      >
        Leave challenge
      </button>
    );
  }

  async function handleLeave() {
    if (!user) return;
    setLeaving(true);
    setError(null);
    try {
      await leaveChallenge(challengeId, await user.getIdToken());
      router.push("/challenges");
    } catch {
      setError("Could not leave the challenge. Please try again.");
      setLeaving(false);
    }
  }

  return (
    <Card className="border border-error/30">
      <CardHeader>
        <CardTitle>Leave challenge</CardTitle>
        <CardDescription>
          Takes you off the leaderboard
          {activityCount > 0 &&
            ` and deletes your ${activityCount} logged ${activityCount === 1 ? "activity" : "activities"} here`}
          . You can join again with the invite link, but you&apos;d start from zero.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex gap-2">
          <Button variant="destructive" onClick={handleLeave} disabled={leaving}>
            {leaving ? "Leaving…" : "Yes, leave"}
          </Button>
          <Button variant="ghost" onClick={() => setConfirming(false)} disabled={leaving}>
            Cancel
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
