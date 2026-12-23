"use client";

import type { Challenge, ChallengeMember } from "@/types";
import {
  challengeScoring,
  memberScore,
  rankMembersForChallenge,
  standingLine,
} from "@/lib/challenges/scoring";
import { DEFAULT_ZONE_CONFIG, hasZoneBonus } from "@/lib/challenges/zone";
import { formatOrdinal } from "@/lib/format";
import { bonusHintText } from "@/components/challenges/bonus-hint-text";
import { Button } from "@/components/ui/button";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";

/**
 * What a just-saved activity did: what it earned, where that puts you,
 * and in zone challenges the shortest way into the bonus range. Reads the
 * live member list, so place and gap already include the new entry.
 */
export function ActivitySaved({
  challenge,
  members,
  viewerUid,
  earned,
  onDismiss,
}: {
  challenge: Challenge;
  members: ChallengeMember[];
  viewerUid: string;
  /** e.g. "+44.5 pts" */
  earned: string;
  onDismiss: () => void;
}) {
  const ranked = rankMembersForChallenge(challenge, members);
  const index = ranked.findIndex((m) => m.uid === viewerUid);
  if (index < 0) return null;
  const me = ranked[index];

  const isZone = challengeScoring(challenge) === "zone";
  const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
  const hint = isZone ? bonusHintText(me, config) : null;
  const place =
    memberScore(challenge, ranked[0]) > 0 && ranked.length > 1
      ? `${formatOrdinal(index + 1)} of ${ranked.length} · ${standingLine(challenge, ranked, viewerUid)}`
      : null;

  return (
    <section
      aria-label="Activity saved"
      className="flex items-start gap-3 rounded-2xl border border-line bg-raised py-4 pl-5 pr-2"
    >
      <CheckIcon className="mt-1 h-[18px] w-[18px] text-teal" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-base font-semibold text-foreground">Saved, {earned}</p>
        {place && <p className="text-sm text-muted">{place}</p>}
        {isZone && hasZoneBonus(me, config) && (
          <p className="text-sm text-teal">You have the ×{config.bonus.multiplier} bonus</p>
        )}
        {hint && <p className="text-sm text-foreground">{hint}</p>}
      </div>
      <Button variant="ghost" size="icon" className="-mt-2" onClick={onDismiss} aria-label="Dismiss">
        <CloseIcon className="h-[18px] w-[18px]" />
      </Button>
    </section>
  );
}
