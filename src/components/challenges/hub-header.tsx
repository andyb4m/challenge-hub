import Link from "next/link";
import type { User } from "@/types";
import { PlusIcon } from "@/components/ui/icons";

/**
 * Home screen top row: who's signed in, and the create button. No
 * greeting: the screen leads with the challenges themselves.
 */
export function HubHeader({ profile }: { profile: Pick<User, "displayName" | "photoURL"> }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {profile.photoURL ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={profile.photoURL}
            alt=""
            referrerPolicy="no-referrer"
            className="h-8 w-8 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-raised text-sm font-medium text-muted">
            {profile.displayName.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="truncate text-sm font-medium text-foreground">{profile.displayName}</span>
      </div>
      <Link
        href="/challenges/new"
        aria-label="New challenge"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-background transition-colors hover:bg-primary-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <PlusIcon className="h-[18px] w-[18px]" />
      </Link>
    </div>
  );
}
