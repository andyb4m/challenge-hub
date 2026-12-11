"use client";

import type { Challenge, ChallengeMember } from "@/types";
import {
  kindCountFor,
  varietyKinds,
  varietyMaxScore,
  varietyScore,
} from "@/lib/challenges/variety";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CheckIcon } from "@/components/ui/icons";

/** The signed-in member's collection: counted chips lit, rest dimmed. */
export function VarietyCollection({
  challenge,
  member,
}: {
  challenge: Challenge;
  member: ChallengeMember;
}) {
  const kinds = varietyKinds(challenge);
  const score = varietyScore(member, kinds);
  const max = varietyMaxScore(kinds);

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          Your collection · {score}/{max}
        </CardTitle>
        <CardDescription>Each sport you log lights up here</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {kinds.map((kind) => {
            const counted = Math.min(kindCountFor(member, kind.id), kind.maxCount);
            const full = counted >= kind.maxCount;
            return (
              <span
                key={kind.id}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
                  full
                    ? "border-muted bg-raised text-foreground"
                    : counted > 0
                      ? "border-line-light bg-raised text-foreground"
                      : "border-line bg-background-secondary text-faint"
                )}
              >
                {kind.label}
                {kind.maxCount > 1 && ` ${counted}/${kind.maxCount}`}
                {full && (
                  <>
                    <CheckIcon className="h-3.5 w-3.5 text-teal" />
                    <span className="sr-only">, complete</span>
                  </>
                )}
              </span>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
