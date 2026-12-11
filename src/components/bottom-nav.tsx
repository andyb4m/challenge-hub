"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { ActivityIcon, PersonIcon, TrophyIcon } from "@/components/ui/icons";

const ITEMS = [
  {
    href: "/challenges",
    label: "Challenges",
    icon: TrophyIcon,
  },
  {
    href: "/activity",
    label: "Activity",
    icon: ActivityIcon,
  },
  {
    href: "/profile",
    label: "Profile",
    icon: PersonIcon,
  },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-background pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      <div className="mx-auto flex max-w-4xl items-stretch justify-around">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs transition-colors duration-150 motion-reduce:transition-none",
                active ? "text-foreground" : "text-muted hover:text-foreground"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-[18px] w-[18px]" />
              <span className="font-medium">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
