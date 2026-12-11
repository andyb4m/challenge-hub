import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-5 py-8 text-center">
      <h1 className="text-xl font-semibold text-foreground">Page not found</h1>
      <p className="max-w-sm text-sm text-muted">
        This page doesn&apos;t exist, or you don&apos;t have access to it.
        Double-check the link, or head back to your challenges.
      </p>
      <Link href="/challenges" className={buttonVariants({ className: "mt-2" })}>
        Back to challenges
      </Link>
    </main>
  );
}
