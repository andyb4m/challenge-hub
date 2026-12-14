"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { JoinCardSkeleton } from "@/components/challenges/join-card-skeleton";
import { useAuth } from "@/lib/auth/auth-context";
import { findChallengeByToken, joinChallenge } from "@/lib/challenges/service";
import {
  checkJoinEligibility,
  type JoinEligibility,
} from "@/lib/challenges/invite";
import { challengeSummary, localToday } from "@/lib/challenges/scoring";
import { formatDateRange } from "@/lib/format";
import type { Challenge } from "@/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function JoinContent({ token }: { token: string }) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    findChallengeByToken(token)
      .then((found) => (found ? setChallenge(found) : setNotFound(true)))
      .catch(() => setNotFound(true));
  }, [token]);

  if (notFound) {
    return (
      <p className="text-center text-muted">
        This invite link isn&apos;t valid. Ask your friend to send it again.
      </p>
    );
  }

  if (!challenge || !profile) {
    return <JoinCardSkeleton />;
  }

  const eligibility: JoinEligibility = checkJoinEligibility(
    challenge,
    profile,
    localToday()
  );

  async function handleJoin() {
    if (!challenge || !user) return;
    setJoining(true);
    setError(null);
    try {
      const result = await joinChallenge(token, await user.getIdToken());
      if (result.ok) {
        router.push(`/challenges/${result.challengeId}`);
        return;
      }
      setError(
        result.reason === "ended"
          ? "This challenge has ended"
          : result.reason === "not-found"
            ? "This invite link isn't valid any more"
            : "Could not join the challenge. Please try again."
      );
    } catch {
      setError("Could not join the challenge. Please try again.");
    }
    setJoining(false);
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>You&apos;re invited: {challenge.name}</CardTitle>
        <CardDescription>
          {challengeSummary(challenge)} ·{" "}
          {formatDateRange(challenge.startDate, challenge.endDate)}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {challenge.description && (
          <p className="text-sm text-muted">{challenge.description}</p>
        )}
        <p className="text-sm text-muted">
          {challenge.memberCount}{" "}
          {challenge.memberCount === 1 ? "member" : "members"} so far
        </p>

        {eligibility.canJoin ? (
          <Button
            onClick={handleJoin}
            disabled={joining}
            className="self-start"
          >
            {joining ? "Joining…" : "Join challenge"}
          </Button>
        ) : eligibility.reason === "already-member" ? (
          <Button
            variant="outline"
            className="self-start"
            onClick={() => router.push(`/challenges/${challenge.id}`)}
          >
            You&apos;re in. Open challenge
          </Button>
        ) : (
          <p className="text-sm font-medium text-muted">
            This challenge has ended
          </p>
        )}

        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
