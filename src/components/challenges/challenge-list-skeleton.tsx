import { Skeleton } from "@/components/ui/skeleton";

/** Shape-matched to ChallengeCard rows. */
export function ChallengeListSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-2xl border border-line bg-card p-5">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-56" />
        </div>
      ))}
    </div>
  );
}
