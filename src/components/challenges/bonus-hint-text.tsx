import type { ChallengeMember, ZoneConfig } from "@/types";
import { bonusHint } from "@/lib/challenges/zone";
import { formatZoneTime } from "@/lib/format";

/** "10 min more hard training (Z4 or Z5) brings the ×1.15 bonus, worth 94 pts" */
export function bonusHintText(member: ChallengeMember, config: ZoneConfig): string | null {
  const hint = bonusHint(member, config);
  if (!hint) return null;
  const training = hint.kind === "hard" ? "hard training (Z4 or Z5)" : "easy training (Z2)";
  return `${formatZoneTime(hint.minutes)} more ${training} brings the ×${config.bonus.multiplier} bonus, worth ${hint.gain.toLocaleString()} pts`;
}
