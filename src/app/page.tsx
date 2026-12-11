"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/challenges");
    }
  }, [loading, user, router]);

  // Signed-in users land on /challenges instead — avoid flashing the
  // marketing page while that redirect is in flight.
  if (loading || user) {
    return <div className="min-h-[80vh]" />;
  }

  return (
    <main className="flex min-h-[80vh] flex-col items-center justify-center px-5 py-8 text-center">
      <h1 className="text-3xl font-semibold text-foreground sm:text-4xl">
        Challenge Hub
      </h1>
      <p className="mt-3 max-w-md text-base text-muted">
        Fitness challenges with friends. Log workouts by hand or sync them
        from Strava.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/register" className={buttonVariants({ size: "lg" })}>
          Get started
        </Link>
        <Link
          href="/login"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
