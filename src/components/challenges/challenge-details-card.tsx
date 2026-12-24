"use client";

import { useState, type FormEvent } from "react";
import type { Activity, Challenge } from "@/types";
import { updateChallengeDetails, type ChallengeDetails } from "@/lib/challenges/service";
import { challengeDetailsSchema, loggedDateSpan } from "@/lib/challenges/validation";
import { firstError } from "@/lib/auth/validation";
import { formatDayShort } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function detailsOf(challenge: Challenge): ChallengeDetails {
  const { name, description, startDate, endDate } = challenge;
  return { name, description, startDate, endDate };
}

/** Creator-only: rename the challenge, change its description or dates. */
export function ChallengeDetailsCard({
  challenge,
  activities,
}: {
  challenge: Challenge;
  activities: Activity[];
}) {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(() => detailsOf(challenge));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const logged = loggedDateSpan(activities);

  if (!open) {
    return (
      <button
        type="button"
        className="inline-flex min-h-11 items-center self-start rounded text-sm text-muted underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        onClick={() => {
          setDetails(detailsOf(challenge)); // re-sync with the live doc
          setError(null);
          setOpen(true);
        }}
      >
        Edit name and dates
      </button>
    );
  }

  const set = (field: keyof ChallengeDetails) => (e: { target: { value: string } }) =>
    setDetails((d) => ({ ...d, [field]: e.target.value }));

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = challengeDetailsSchema.safeParse(details);
    if (!parsed.success) {
      setError(firstError(parsed));
      return;
    }
    if (logged && parsed.data.startDate > logged.first) {
      setError(`The start can't be after ${formatDayShort(logged.first)}: someone logged an activity that day.`);
      return;
    }
    if (logged && parsed.data.endDate < logged.last) {
      setError(`The end can't be before ${formatDayShort(logged.last)}: someone logged an activity that day.`);
      return;
    }

    setSaving(true);
    try {
      await updateChallengeDetails(challenge.id, parsed.data);
      setOpen(false);
    } catch {
      setError("Could not save the changes. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit name and dates</CardTitle>
        <CardDescription>Changes apply to everyone right away</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="editName">Name</Label>
            <Input id="editName" value={details.name} onChange={set("name")} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="editDescription">Description (optional)</Label>
            <Input id="editDescription" value={details.description} onChange={set("description")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="editStart">Starts</Label>
              <Input id="editStart" type="date" value={details.startDate} onChange={set("startDate")} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="editEnd">Ends</Label>
              <Input
                id="editEnd"
                type="date"
                min={details.startDate}
                value={details.endDate}
                onChange={set("endDate")}
                required
              />
            </div>
          </div>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
