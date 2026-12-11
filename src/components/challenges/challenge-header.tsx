import Link from "next/link";
import type { Activity, Challenge, ChallengeMember } from "@/types";
import {
  challengeStatus,
  challengeTypeLabel,
  localToday,
  rankMembersForChallenge,
} from "@/lib/challenges/scoring";
import { formatDateRange, formatDayShort, formatOrdinal } from "@/lib/format";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { InviteLinkButton } from "@/components/challenges/invite-link-button";
import { ChallengeRecapLauncher } from "@/components/challenges/challenge-recap";

/**
 * Challenge page header: back link, title with the invite icon button,
 * one meta line, the description as typed, and a status row ("Finished
 * 30 Nov · You placed 3rd of 6" with "See recap", or "Starts 1 Dec").
 */
export function ChallengeHeader({
  challenge,
  members,
  activities,
  viewerUid,
  isMember,
}: {
  challenge: Challenge;
  members: ChallengeMember[];
  activities: Activity[];
  viewerUid: string;
  isMember: boolean;
}) {
  const status = challengeStatus(challenge, localToday());
  const myIndex = rankMembersForChallenge(challenge, members).findIndex((m) => m.uid === viewerUid);
  const myPlace = myIndex >= 0 ? myIndex + 1 : null;

  return (
    <header className="flex flex-col gap-3">
      <Link
        href="/challenges"
        className="flex items-center gap-1.5 self-start text-sm text-muted hover:text-foreground"
      >
        <ArrowLeftIcon />
        Challenges
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-xl font-semibold text-foreground">{challenge.name}</h1>
          <p className="text-sm text-muted">
            {challengeTypeLabel(challenge)} · {formatDateRange(challenge.startDate, challenge.endDate)} ·{" "}
            {members.length || challenge.memberCount}{" "}
            {(members.length || challenge.memberCount) === 1 ? "member" : "members"}
          </p>
        </div>
        {isMember && (
          <div className="-mr-2 -mt-1.5">
            <InviteLinkButton token={challenge.inviteToken} />
          </div>
        )}
      </div>
      {challenge.description && (
        <p className="text-sm text-muted">{challenge.description}</p>
      )}
      {status === "ended" && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-card px-5 py-4">
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-sm text-muted">Finished {formatDayShort(challenge.endDate)}</p>
            {myPlace && (
              <p className="text-sm font-medium text-foreground">
                You placed {formatOrdinal(myPlace)} of {members.length}
              </p>
            )}
          </div>
          {isMember && (
            <ChallengeRecapLauncher
              challenge={challenge}
              members={members}
              activities={activities}
              viewerUid={viewerUid}
            />
          )}
        </div>
      )}
      {status === "upcoming" && (
        <p className="rounded-2xl border border-line bg-card px-5 py-4 text-sm text-muted">
          Starts {formatDayShort(challenge.startDate)}
        </p>
      )}
    </header>
  );
}
