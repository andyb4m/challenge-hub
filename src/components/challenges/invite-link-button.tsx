"use client";

import { useState } from "react";
import { buildJoinUrl } from "@/lib/challenges/invite";
import { Button } from "@/components/ui/button";
import { CheckIcon, LinkIcon } from "@/components/ui/icons";

export function InviteLinkButton({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const url = buildJoinUrl(token, window.location.origin);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API can be unavailable (http, permissions) — show the URL
      window.prompt("Copy this invite link:", url);
    }
  }

  return (
    <>
      {/* Icon button; the label stays constant and the live region below
          announces the copy (an icon swap alone isn't announced). */}
      <Button
        variant="ghost"
        size="icon"
        onClick={handleCopy}
        aria-label="Copy invite link"
        title={copied ? "Copied" : "Copy invite link"}
        className={copied ? "text-teal hover:text-teal" : undefined}
      >
        {copied ? <CheckIcon className="h-[18px] w-[18px]" /> : <LinkIcon className="h-[18px] w-[18px]" />}
      </Button>
      {/* A changed button label isn't announced; a live region is. */}
      <span role="status" className="sr-only">
        {copied ? "Invite link copied" : ""}
      </span>
    </>
  );
}
