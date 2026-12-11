import Link from "next/link";
import type { Challenge } from "@/types";
import { challengeStatus, challengeTypeLabel, localToday } from "@/lib/challenges/scoring";
import { formatDateRange, formatDayShort } from "@/lib/format";
import { ChevronRightIcon } from "@/components/ui/icons";

/** One challenge as a row: name, status line, meta line. */
export function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const status = challengeStatus(challenge, localToday());
  const statusLine =
    status === "upcoming"
      ? `Starts ${formatDayShort(challenge.startDate)}`
      : status === "active"
        ? `Active · ends ${formatDayShort(challenge.endDate)}`
        : `Finished ${formatDayShort(challenge.endDate)}`;

  return (
    <Link
      href={`/challenges/${challenge.id}`}
      className="group flex items-center gap-3 rounded-2xl border border-line bg-card p-5 transition-colors hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h3 className="text-base font-semibold text-foreground">{challenge.name}</h3>
        <p className="text-sm text-muted">{statusLine}</p>
        <p className="text-xs text-faint">
          {formatDateRange(challenge.startDate, challenge.endDate)} · {challenge.memberCount}{" "}
          {challenge.memberCount === 1 ? "member" : "members"} · {challengeTypeLabel(challenge)}
        </p>
      </div>
      <ChevronRightIcon className="h-[18px] w-[18px] text-faint transition-colors group-hover:text-muted" />
    </Link>
  );
}
