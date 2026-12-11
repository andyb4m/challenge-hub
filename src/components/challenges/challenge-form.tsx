"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type {
  CreateChallengeInput,
  SportType,
  ChallengeGoalUnit,
  ChallengeScoring,
} from "@/types";
import { createChallenge } from "@/lib/challenges/service";
import {
  createChallengeSchema,
  GOAL_UNIT_LABELS,
  GOAL_UNITS,
  SPORT_TYPES,
} from "@/lib/challenges/validation";
import { firstError } from "@/lib/auth/validation";
import { localToday } from "@/lib/challenges/scoring";
import { defaultVarietyKinds } from "@/lib/challenges/variety";
import { VarietyKindsEditor } from "@/components/challenges/variety-kinds-editor";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";
import { ZoneConfigEditor } from "@/components/challenges/zone-config-editor";
import type { VarietyKindConfig, ZoneConfig } from "@/types";
import { useAuth } from "@/lib/auth/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

const SCORING_OPTIONS: {
  value: ChallengeScoring;
  label: string;
  blurb: string;
}[] = [
  {
    value: "goal",
    label: "Goal",
    blurb: "One sport, race to a target in km, minutes or activities",
  },
  {
    value: "zone",
    label: "Zone points",
    blurb: "Heart-rate zone minutes earn points, with a bonus for mostly easy training",
  },
  {
    value: "variety",
    label: "Variety",
    blurb: "Most different sports wins. You set the list and how often each counts",
  },
];

export function ChallengeForm() {
  const router = useRouter();
  const { profile } = useAuth();
  const [scoring, setScoring] = useState<ChallengeScoring>("goal");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sportType, setSportType] = useState<SportType>("Run");
  const [goalValue, setGoalValue] = useState("");
  const [goalUnit, setGoalUnit] = useState<ChallengeGoalUnit>("distance_km");
  const [varietyKinds, setVarietyKinds] = useState<VarietyKindConfig[]>(
    defaultVarietyKinds
  );
  const [zoneConfig, setZoneConfig] = useState<ZoneConfig>(DEFAULT_ZONE_CONFIG);
  const [startDate, setStartDate] = useState(localToday());
  const [endDate, setEndDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!profile) return;

    const isGoal = scoring === "goal";
    const input: CreateChallengeInput = {
      name,
      description,
      scoring,
      sportType: isGoal ? sportType : null,
      goal: isGoal ? { value: Number(goalValue), unit: goalUnit } : null,
      varietyConfig:
        scoring === "variety"
          ? { kinds: varietyKinds.map((k) => ({ ...k, label: k.label.trim() })) }
          : null,
      zoneConfig: scoring === "zone" ? zoneConfig : null,
      startDate,
      endDate,
    };

    const parsed = createChallengeSchema.safeParse(input);
    const validationError = firstError(parsed);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    try {
      const challengeId = await createChallenge(input, profile);
      router.push(`/challenges/${challengeId}`);
    } catch {
      setError("Could not create the challenge. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>New challenge</CardTitle>
        <CardDescription>
          Pick a format and dates, then share the invite link with your
          friends.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label id="challengeTypeLabel">Challenge type</Label>
            <div
              role="group"
              aria-labelledby="challengeTypeLabel"
              className="grid gap-2 sm:grid-cols-3"
            >
              {SCORING_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setScoring(option.value)}
                  aria-pressed={scoring === option.value}
                  className={cn(
                    "flex min-h-11 flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card motion-reduce:transition-none",
                    scoring === option.value
                      ? "border-muted bg-raised"
                      : "border-line bg-background-secondary hover:border-line-light"
                  )}
                >
                  <span className="text-sm font-semibold text-foreground">
                    {option.label}
                  </span>
                  <span className="text-xs text-muted">{option.blurb}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              placeholder={
                scoring === "zone"
                  ? "SummerFit 2027"
                  : scoring === "variety"
                    ? "Try everything August"
                    : "June running challenge"
              }
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description (optional)</Label>
            <Input
              id="description"
              placeholder="Loser buys the beers"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {scoring === "goal" && (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="sportType">Sport</Label>
                <Select
                  id="sportType"
                  value={sportType}
                  onChange={(e) => setSportType(e.target.value as SportType)}
                >
                  {SPORT_TYPES.map((sport) => (
                    <option key={sport} value={sport}>
                      {sport === "WeightTraining" ? "Weight training" : sport}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="goalValue">Goal</Label>
                  <Input
                    id="goalValue"
                    type="number"
                    step="any"
                    min="0"
                    placeholder="100"
                    value={goalValue}
                    onChange={(e) => setGoalValue(e.target.value)}
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="goalUnit">Measured in</Label>
                  <Select
                    id="goalUnit"
                    value={goalUnit}
                    onChange={(e) =>
                      setGoalUnit(e.target.value as ChallengeGoalUnit)
                    }
                  >
                    {GOAL_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {GOAL_UNIT_LABELS[unit]}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </>
          )}

          {scoring === "zone" && (
            <>
              <p className="text-sm text-muted">
                Heart-rate zone minutes and flat-point workouts earn points.
                Keeping most training at low intensity earns a bonus. The
                defaults below are a good start; change them if you like.
              </p>
              <ZoneConfigEditor config={zoneConfig} onChange={setZoneConfig} />
            </>
          )}

          {scoring === "variety" && (
            <>
              <p className="text-sm text-muted">
                Whoever collects the most activities from the list wins. Each
                one counts up to its limit, set per activity below. You can
                edit the list later.
              </p>
              <VarietyKindsEditor kinds={varietyKinds} onChange={setVarietyKinds} />
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="startDate">Starts</Label>
              <Input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="endDate">Ends</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}

          <Button type="submit" className="self-start" disabled={submitting}>
            {submitting ? "Creating…" : "Create challenge"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
