"use client";

import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { BottomNav } from "@/components/bottom-nav";
import { SiteFooter } from "@/components/site-footer";
import { cn } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  return (
    <>
      <div className={cn("flex-1", user && "pb-16 sm:pb-0")}>{children}</div>
      {/* Legal links: footer while signed out (landing, sign-in, register,
          so they're reachable before registration); signed-in users find
          them at the bottom of /profile instead. */}
      {!loading && !user && <SiteFooter />}
      {user && <BottomNav />}
    </>
  );
}
