"use client";

import { useState } from "react";
import { buildJoinUrl } from "@/lib/challenges/invite";
import { Button } from "@/components/ui/button";

/**
 * Shown while the creator is still alone in a challenge: inviting people
 * is the next step. Phones get the system share sheet (WhatsApp, etc.);
 * elsewhere the link is copied.
 */
export function InviteFriendsCard({ name, token }: { name: string; token: string }) {
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = buildJoinUrl(token, window.location.origin);
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title: name, text: `Join "${name}" on Challenge Hub`, url });
        return;
      } catch (err) {
        // Closing the share sheet isn't an error; anything else falls back to copying
        if (err instanceof Error && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      window.prompt("Copy this invite link:", url);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-foreground">Invite your friends</h2>
        <p className="text-sm text-muted">
          You&apos;re the only one here so far. Anyone with the link can join
          until the challenge ends.
        </p>
      </div>
      <Button className="w-full sm:w-auto sm:self-start" onClick={handleShare}>
        {copied ? "Link copied" : "Share invite link"}
      </Button>
      <span role="status" className="sr-only">
        {copied ? "Invite link copied" : ""}
      </span>
    </section>
  );
}
