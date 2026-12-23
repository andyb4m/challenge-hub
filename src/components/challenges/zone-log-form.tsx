"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Activity, Challenge, ZoneActivityKind } from "@/types";
import { logZoneActivity, parseZoneScreenshot } from "@/lib/challenges/service";
import {
  zoneActivitySchema,
  isDateInChallengeWindow,
} from "@/lib/challenges/validation";
import { firstError } from "@/lib/auth/validation";
import { localToday } from "@/lib/challenges/scoring";
import {
  DEFAULT_ZONE_CONFIG,
  othersUsedInDay,
  recoveryUsedInWeek,
  zoneActivityPoints,
  type OthersTier,
  type ZoneActivityInput,
  type ZoneMinutes,
} from "@/lib/challenges/zone";
import { useAuth } from "@/lib/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLogFormOpen } from "@/components/challenges/use-log-form";
import { cn } from "@/lib/utils";
import { formatDateRange } from "@/lib/format";

// Error codes from /api/zones/parse-screenshot (via parseZoneScreenshot)
const SCAN_ERROR_MESSAGES: Record<string, string> = {
  "rate-limited":
    "You've hit today's scan limit — try again tomorrow, or enter it manually below.",
  "too-large":
    "That image is over 5 MB — try a screenshot rather than a photo, or enter it manually.",
  "unsupported-type":
    "That file type isn't supported — use a PNG or JPEG screenshot, or enter it manually.",
  unauthenticated: "Your sign-in expired — reload the page and try again.",
  "server-misconfigured":
    "Scanning isn't set up on this deployment yet — enter it manually for now.",
  "limit-check-failed":
    "Couldn't check your daily scan limit — try again in a moment.",
  "parse-failed":
    "The scan service is unavailable right now — enter it manually, or try again later.",
};
const SCAN_ERROR_FALLBACK =
  "Could not read that screenshot. Please try again or enter it manually.";

const KIND_PILLS: { value: ZoneActivityKind; label: string }[] = [
  { value: "zone-training", label: "Zone training" },
  { value: "others", label: "Other workout" },
  { value: "recovery", label: "Recovery" },
];

const ZONE_FIELDS = ["z2", "z3", "z4", "z5"] as const;

type ZoneTime = { min: string; sec: string };
const EMPTY_ZONE_TIMES: Record<(typeof ZONE_FIELDS)[number], ZoneTime> = {
  z2: { min: "", sec: "" },
  z3: { min: "", sec: "" },
  z4: { min: "", sec: "" },
  z5: { min: "", sec: "" },
};

/** Decimal minutes from a {min, sec} pair, e.g. 22 min 30 sec -> 22.5. */
function zoneTimeToMinutes(t: ZoneTime): number {
  return (Number(t.min) || 0) + (Number(t.sec) || 0) / 60;
}

/** Inverse of zoneTimeToMinutes, for pre-filling from a scanned screenshot. */
function minutesToZoneTime(totalMinutes: number): ZoneTime {
  const whole = Math.floor(totalMinutes);
  const sec = Math.round((totalMinutes - whole) * 60);
  return sec === 60
    ? { min: String(whole + 1), sec: "0" }
    : { min: String(whole), sec: String(sec) };
}

function zoneMinutesToZoneTimes(
  zones: ZoneMinutes
): Record<(typeof ZONE_FIELDS)[number], ZoneTime> {
  return {
    z2: minutesToZoneTime(zones.z2),
    z3: minutesToZoneTime(zones.z3),
    z4: minutesToZoneTime(zones.z4),
    z5: minutesToZoneTime(zones.z5),
  };
}

// Tab order for auto-advance: min -> sec -> next zone's min -> ...
const FIELD_ORDER = ZONE_FIELDS.flatMap((zone) => [
  `${zone}-min`,
  `${zone}-sec`,
]);

export function ZoneLogForm({
  challenge,
  uid,
  activities,
  onSaved,
}: {
  challenge: Challenge;
  uid: string;
  activities: Activity[];
  /** Called with what the entry earned, e.g. "+44.5 pts" */
  onSaved: (earned: string) => void;
}) {
  const { user } = useAuth();
  const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
  const [open, setOpen] = useLogFormOpen();
  const [kind, setKind] = useState<ZoneActivityKind>("zone-training");
  const [date, setDate] = useState(localToday());
  const [zones, setZones] = useState(EMPTY_ZONE_TIMES);
  const [tier, setTier] = useState<OthersTier>("30");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const pendingAdvance = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  async function handleScreenshot(file: File | undefined) {
    if (!file || !user) return;
    setScanning(true);
    setError(null);
    try {
      const idToken = await user.getIdToken();
      const result = await parseZoneScreenshot(file, idToken);
      if (!result.found) {
        setError(
          "Couldn't find a zone breakdown in that screenshot — try a clearer photo, or enter it manually below."
        );
        return;
      }
      setZones(zoneMinutesToZoneTimes(result.zones));
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      setError(SCAN_ERROR_MESSAGES[code] ?? SCAN_ERROR_FALLBACK);
    } finally {
      setScanning(false);
      if (screenshotInputRef.current) screenshotInputRef.current.value = "";
    }
  }

  useEffect(() => {
    const timers = pendingAdvance.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  // Auto-advances to the next field once this one looks done — lets someone
  // type the whole zone-training section without touching the screen
  // between fields. Seconds always cap at 2 digits, so 2 digits there means
  // done. Minutes allow a 3rd digit (100+ min zones are real — a long run's
  // aerobic zone easily clears that), so 2 digits only *might* be done:
  // wait briefly for a possible 3rd before advancing, canceling the wait if
  // it arrives. Without this, typing "100" got cut to "10" the instant the
  // 2nd digit landed, with no way to finish the number.
  function focusNextAfter(fieldId: string, digits: string) {
    if (pendingAdvance.current[fieldId]) {
      clearTimeout(pendingAdvance.current[fieldId]);
      delete pendingAdvance.current[fieldId];
    }
    if (digits.length < 2) return;
    const next = FIELD_ORDER[FIELD_ORDER.indexOf(fieldId) + 1];
    if (!next) return;

    const maxDigits = fieldId.endsWith("-min") ? 3 : 2;
    if (digits.length >= maxDigits) {
      fieldRefs.current[next]?.focus();
      return;
    }
    pendingAdvance.current[fieldId] = setTimeout(() => {
      delete pendingAdvance.current[fieldId];
      fieldRefs.current[next]?.focus();
    }, 500);
  }

  function buildInput(): ZoneActivityInput & { date: string } {
    if (kind === "zone-training") {
      return {
        kind,
        date,
        zones: {
          z2: zoneTimeToMinutes(zones.z2),
          z3: zoneTimeToMinutes(zones.z3),
          z4: zoneTimeToMinutes(zones.z4),
          z5: zoneTimeToMinutes(zones.z5),
        },
      };
    }
    if (kind === "others") return { kind, date, tier };
    return { kind, date };
  }

  const previewPoints = zoneActivityPoints(buildInput(), config);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const input = buildInput();
    const parsed = zoneActivitySchema.safeParse(input);
    const validationError = firstError(parsed);
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!isDateInChallengeWindow(input.date, challenge)) {
      setError(
        `The date must be within ${formatDateRange(challenge.startDate, challenge.endDate)}.`
      );
      return;
    }
    if (
      input.kind === "recovery" &&
      recoveryUsedInWeek(activities, uid, input.date)
    ) {
      setError(
        "Recovery is already logged this week. It counts once per calendar week."
      );
      return;
    }
    if (input.kind === "others" && othersUsedInDay(activities, uid, input.date)) {
      setError("Another workout is already logged that day. It counts once per day.");
      return;
    }

    setSubmitting(true);
    try {
      await logZoneActivity(input, challenge, uid);
      onSaved(`+${zoneActivityPoints(input, config).toLocaleString()} pts`);
      setZones(EMPTY_ZONE_TIMES);
      setOpen(false);
    } catch {
      setError("Could not save the activity. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} className="self-start">
        Log activity
      </Button>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log your activity</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div
            role="group"
            aria-label="Activity type"
            className="grid grid-cols-3 gap-2"
          >
            {KIND_PILLS.map((pill) => (
              <button
                key={pill.value}
                type="button"
                onClick={() => setKind(pill.value)}
                aria-pressed={kind === pill.value}
                className={cn(
                  "flex min-h-11 items-center justify-center rounded-xl border px-2 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                  kind === pill.value
                    ? "border-muted bg-raised text-foreground"
                    : "border-line bg-background-secondary text-muted hover:border-line-light hover:text-foreground"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="zoneDate">Date</Label>
            <Input
              id="zoneDate"
              type="date"
              value={date}
              min={challenge.startDate}
              max={challenge.endDate}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          {kind === "zone-training" && (
            <div className="flex flex-col gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => screenshotInputRef.current?.click()}
                disabled={scanning}
              >
                {scanning ? (
                  "Reading screenshot…"
                ) : (
                  <>
                    Scan screenshot
                  </>
                )}
              </Button>
              <input
                ref={screenshotInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleScreenshot(e.target.files?.[0])}
              />
              <p className="text-xs text-faint">
                A Garmin, Polar or Strava zone summary — fills in the fields
                below for you to check before saving. Sent to Anthropic for
                one-time processing; never stored.
              </p>
            </div>
          )}

          {kind === "zone-training" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {ZONE_FIELDS.map((zone) => (
                <div key={zone} className="flex flex-col gap-1.5">
                  <Label htmlFor={`zone-${zone}-min`} className="uppercase">
                    {zone} <span className="normal-case">min:sec</span>
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`zone-${zone}-min`}
                      ref={(el) => {
                        fieldRefs.current[`${zone}-min`] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="mm"
                      aria-label={`${zone} minutes`}
                      className="w-full px-2 text-center"
                      value={zones[zone].min}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, "").slice(0, 3);
                        setZones({
                          ...zones,
                          [zone]: { ...zones[zone], min: digits },
                        });
                        focusNextAfter(`${zone}-min`, digits);
                      }}
                    />
                    <span className="text-muted">:</span>
                    <Input
                      ref={(el) => {
                        fieldRefs.current[`${zone}-sec`] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="ss"
                      aria-label={`${zone} seconds`}
                      className="w-full px-2 text-center"
                      value={zones[zone].sec}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
                        // Only coerce when the typed value is actually out of
                        // range — a plain Number→String round-trip here would
                        // strip a leading zero the moment the second digit
                        // lands (e.g. "05" -> "5"), right when auto-advance
                        // also fires, making it maximally visible.
                        const sec = Number(digits) > 59 ? "59" : digits;
                        setZones({ ...zones, [zone]: { ...zones[zone], sec } });
                        focusNextAfter(`${zone}-sec`, digits);
                      }}
                    />
                  </div>
                  <span className="text-xs text-faint">
                    ×{config.multipliers[zone]} pts/min
                  </span>
                </div>
              ))}
            </div>
          )}

          {kind === "others" && (
            <div className="flex flex-col gap-1.5">
              <Label id="zoneDurationLabel">Duration</Label>
              <div
                role="group"
                aria-labelledby="zoneDurationLabel"
                className="grid grid-cols-2 gap-2"
              >
                {(["30", "60"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTier(t)}
                    aria-pressed={tier === t}
                    className={cn(
                      "min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card",
                      tier === t
                        ? "border-muted bg-raised text-foreground"
                        : "border-line bg-background-secondary text-muted hover:border-line-light hover:text-foreground"
                    )}
                  >
                    ≥{t} min ·{" "}
                    {t === "60"
                      ? config.othersPoints.sixtyMin
                      : config.othersPoints.thirtyMin}{" "}
                    pts
                  </button>
                ))}
              </div>
            </div>
          )}

          {kind === "recovery" && (
            <p className="text-sm text-muted">
              Yoga, stretching, sauna: {config.recoveryPoints} pts, once per
              calendar week. Counts toward your low-intensity share.
            </p>
          )}

          <p className="text-sm text-muted">
            This entry earns{" "}
            <span className="font-semibold text-foreground">{previewPoints.toLocaleString()} points</span>
          </p>

          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button type="submit" disabled={submitting}>
              {submitting ? (
                "Saving…"
              ) : (
                "Save activity"
              )}
            </Button>
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
