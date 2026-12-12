import Link from "next/link";
import type { AdminUserSummary } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { StravaBadge } from "@/components/strava-badge";

export function AdminUserList({ users }: { users: AdminUserSummary[] }) {
  if (users.length === 0) {
    return (
      <Card>
        <CardContent className="p-5 text-sm text-muted">No users yet</CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {users.map((user) => (
        <Link key={user.uid} href={`/admin/users/${user.uid}`} className="block">
          <Card className="transition-colors duration-150 hover:bg-raised motion-reduce:transition-none">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-foreground">
                  {user.displayName}
                  {user.stravaConnected && (
                    <StravaBadge className="ml-1.5" />
                  )}
                </p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <div className="shrink-0 text-right text-xs text-muted">
                <p>
                  {user.challengeCount} {user.challengeCount === 1 ? "challenge" : "challenges"} ·{" "}
                  {user.activityCount} {user.activityCount === 1 ? "activity" : "activities"}
                </p>
                <p className="text-faint">
                  {user.lastActivityDate
                    ? `Last active ${user.lastActivityDate}`
                    : "No activity yet"}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
