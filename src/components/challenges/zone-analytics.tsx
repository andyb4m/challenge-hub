"use client";

import type { Challenge, ChallengeMember } from "@/types";
import {
  DEFAULT_ZONE_CONFIG,
  displayRatioPercent,
  hasZoneBonus,
  lowIntensityRatio,
} from "@/lib/challenges/zone";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { bonusHintText } from "@/components/challenges/bonus-hint-text";
import { challengeStatus, localToday } from "@/lib/challenges/scoring";
import { cn } from "@/lib/utils";

/**
 * "Low-intensity share": each member's bonus ratio (easy vs hard
 * training, Z3 excluded) on a track with the bonus range shaded teal.
 * Teal marker and figure inside the range, light grey outside; no
 * red/green. Band and multiplier come from the challenge's zone rules.
 */
export function ZoneAnalytics({
  challenge,
  members,
  currentUid,
}: {
  challenge: Challenge;
  members: ChallengeMember[];
  currentUid?: string;
}) {
  const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
  const low = Math.round(config.bonus.low * 100);
  const high = Math.round(config.bonus.high * 100);
  const withActivity = members.filter((m) => lowIntensityRatio(m) !== null);

  const me = members.find((m) => m.uid === currentUid);
  const myHint =
    me && challengeStatus(challenge, localToday()) === "active" ? bonusHintText(me, config) : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Low-intensity share</CardTitle>
        <CardDescription>
          Easy (Z2 + recovery) as a share of easy plus hard (Z4 + Z5) training. Bonus range {low}–{high}%
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {withActivity.length === 0 ? (
          <p className="text-sm text-muted">No zone training logged yet</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {withActivity.map((member) => {
              const ratio = lowIntensityRatio(member)!;
              const inBand = hasZoneBonus(member, config);
              const isMe = member.uid === currentUid;
              return (
                <li key={member.uid} className="flex flex-col gap-2 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className={cn("truncate", isMe ? "font-semibold text-foreground" : "text-foreground")}>
                      {member.displayName}
                      {isMe && <span className="ml-2 text-xs font-medium text-primary">You</span>}
                    </span>
                    <span className={cn("shrink-0 font-medium", inBand ? "text-teal" : "text-muted")}>
                      {displayRatioPercent(ratio, config)}%
                      <span className="sr-only">
                        {inBand ? ", in the bonus range" : ", outside the bonus range"}
                      </span>
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-background-secondary" aria-hidden="true">
                    <div
                      className="absolute inset-y-0 bg-teal/25"
                      style={{ left: `${config.bonus.low * 100}%`, width: `${(config.bonus.high - config.bonus.low) * 100}%` }}
                    />
                    <div
                      className={cn(
                        "absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full",
                        inBand ? "bg-teal" : "bg-muted"
                      )}
                      style={{ left: `${ratio * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {myHint && <p className="text-sm text-foreground">{myHint}</p>}
        <p className="text-xs text-muted">
          Inside the shaded range, all your points count ×{config.bonus.multiplier}
        </p>
      </CardContent>
    </Card>
  );
}
