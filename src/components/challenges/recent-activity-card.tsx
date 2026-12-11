import type { RecentActivity } from "@/lib/challenges/service";
import { formatDayShort } from "@/lib/format";
import { Card, CardContent } from "@/components/ui/card";
import { StravaBadge } from "@/components/strava-badge";

/** Groups in order of each challenge's most recent activity. */
export function groupByChallenge(activities: RecentActivity[]) {
  const groups: { challengeId: string; challengeName: string; items: RecentActivity[] }[] = [];
  for (const activity of activities) {
    const group = groups.find((g) => g.challengeId === activity.challengeId);
    if (group) group.items.push(activity);
    else groups.push({ challengeId: activity.challengeId, challengeName: activity.challengeName, items: [activity] });
  }
  return groups;
}

/**
 * Recent activity, grouped under each challenge's name so a row only
 * needs the activity name and a short date. Names wrap instead of
 * truncating. When there's just one challenge, the caller can show its
 * name in the section title and pass `labelSingleGroup={false}`.
 */
export function RecentActivityCard({
  activities,
  labelSingleGroup = true,
}: {
  activities: RecentActivity[];
  labelSingleGroup?: boolean;
}) {
  const groups = groupByChallenge(activities);
  const showLabels = groups.length > 1 || labelSingleGroup;

  return (
    <Card>
      <CardContent className="p-5">
        {groups.length === 0 ? (
          <p className="text-sm text-muted">No activity logged yet</p>
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((group) => (
              <section key={group.challengeId} className="flex flex-col gap-2">
                {showLabels && (
                  <h3 className="text-xs font-medium text-faint">{group.challengeName}</h3>
                )}
                <ul className="flex flex-col">
                  {group.items.map((activity) => (
                    <li
                      key={activity.id}
                      className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 text-sm first:pt-0 last:border-b-0 last:pb-0"
                    >
                      <span className="min-w-0 flex-1 text-foreground">
                        {activity.name}
                        {activity.source === "strava" && <StravaBadge className="ml-1.5" />}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{formatDayShort(activity.startDate)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
