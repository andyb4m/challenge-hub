"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Activity, Challenge, ChallengeMember } from "@/types";
import {
  buildChallengeRecap,
  formatMinutesLong,
  type ChallengeRecapData,
  type Highlight,
  type MemberRecap,
} from "@/lib/challenges/recap";
import { challengeScoring, formatGoal } from "@/lib/challenges/scoring";
import { DEFAULT_ZONE_CONFIG } from "@/lib/challenges/zone";
import { Button } from "@/components/ui/button";
import { SERIES_COLORS } from "@/components/challenges/series-colors";
import { cn } from "@/lib/utils";

interface RecapProps {
  challenge: Challenge;
  members: ChallengeMember[];
  activities: Activity[];
  viewerUid: string;
}

/**
 * "See recap" button for an ended challenge. Also opens the recap by
 * itself the first time someone visits the ended challenge on this
 * device (remembered in localStorage; if storage is unavailable it just
 * doesn't auto-open), and whenever the URL ends in #recap (the home
 * screen's "See recap" link). Waits until activities have loaded, so the
 * recap never flashes up with empty numbers.
 */
export function ChallengeRecapLauncher(props: RecapProps) {
  const [open, setOpen] = useState(false);
  const ready = props.members.length > 0 && props.activities.length > 0;
  const challengeId = props.challenge.id;

  useEffect(() => {
    if (!ready) return;
    // "See recap" links elsewhere (the home screen) open it on purpose
    if (window.location.hash === "#recap") {
      // Opening depends on the URL and localStorage, which only exist after
      // hydration, so this can't be derived during render.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOpen(true);
      return;
    }
    const key = `recap-seen:${challengeId}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      return;
    }
    setOpen(true);
  }, [ready, challengeId]);

  return (
    <>
      <Button onClick={() => setOpen(true)} className="shrink-0">
        See recap
      </Button>
      {open && <ChallengeRecap {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

const [CORAL, TURQUOISE, SUN, MAGENTA, EMERALD, VIOLET, ROSE, BLUE] = SERIES_COLORS;

interface Slide {
  key: string;
  accent: string;
  content: ReactNode;
}

/**
 * "Story" recap of an ended challenge: a full-screen, click-through set of
 * slides, first about the viewer, then highlights across the group.
 * Hand-rolled dialog (no UI library, same approach as AccountMenu): Escape
 * closes, arrow keys and the Back/Next buttons move between slides, and a
 * tap on the left third of a slide goes back, anywhere else forward.
 */
export function ChallengeRecap({
  challenge,
  members,
  activities,
  viewerUid,
  onClose,
}: RecapProps & { onClose: () => void }) {
  const recap = useMemo(
    () => buildChallengeRecap(challenge, members, activities, viewerUid),
    [challenge, members, activities, viewerUid]
  );
  const slides = useMemo(() => buildSlides(challenge, recap), [challenge, recap]);
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const isLast = index === slides.length - 1;

  function next() {
    if (isLast) onClose();
    else setIndex((i) => i + 1);
  }
  function back() {
    setIndex((i) => Math.max(0, i - 1));
  }

  // Focus moves into the dialog on open and back to whatever had it on
  // close; the page behind doesn't scroll while the recap is up.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    nextRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  // Read through a ref so the listener (registered once) always sees the
  // current slide, without re-registering on every step.
  const handlers = useRef({ next, back, onClose });
  useEffect(() => {
    handlers.current = { next, back, onClose };
  });
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") handlers.current.onClose();
      else if (event.key === "ArrowRight") handlers.current.next();
      else if (event.key === "ArrowLeft") handlers.current.back();
      else if (event.key === "Tab") trapFocus(event, dialogRef.current);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const slide = slides[index];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recap-title"
        className="relative flex h-full w-full flex-col overflow-hidden bg-background-secondary sm:h-[min(780px,100%)] sm:max-w-sm sm:rounded-3xl"
      >
        <h2 id="recap-title" className="sr-only">
          {challenge.name} recap
        </h2>

        {/* Decorative colour block, one accent per slide */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rotate-12 rounded-[2.5rem] opacity-90 transition-colors duration-500 motion-reduce:transition-none"
          style={{ backgroundColor: slide.accent }}
        />

        <div className="relative flex items-center gap-3 px-4 pt-4">
          <div className="flex flex-1 gap-1" aria-hidden="true">
            {slides.map((s, i) => (
              <span
                key={s.key}
                className={cn(
                  "h-1 flex-1 rounded-full",
                  i <= index ? "bg-foreground" : "bg-foreground/25"
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recap"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-background/60 text-foreground hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Tap zones: left third back, the rest forward (mouse/touch only;
            keyboard and screen-reader users have the buttons below). */}
        <div
          className="relative flex flex-1 cursor-pointer flex-col justify-center overflow-y-auto px-7 py-6"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            if (event.clientX - box.left < box.width / 3) back();
            else next();
          }}
        >
          <div
            key={slide.key}
            aria-live="polite"
            aria-atomic="true"
            className="animate-recap-in motion-reduce:animate-none"
          >
            <p className="sr-only">
              Slide {index + 1} of {slides.length}
            </p>
            {slide.content}
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-3 px-5 pb-5">
          <Button
            variant="ghost"
            size="sm"
            onClick={back}
            disabled={index === 0}
            className={cn(index === 0 && "invisible")}
          >
            Back
          </Button>
          <Button ref={nextRef} size="sm" onClick={next}>
            {isLast ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function trapFocus(event: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const focusable = Array.from(
    root.querySelectorAll<HTMLElement>("button:not([disabled])")
  );
  if (focusable.length === 0) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

// ---------------------------------------------------------------------
// Slides
// ---------------------------------------------------------------------

function buildSlides(challenge: Challenge, recap: ChallengeRecapData): Slide[] {
  const slides: Slide[] = [
    { key: "intro", accent: CORAL, content: <IntroSlide challenge={challenge} recap={recap} /> },
  ];
  const me = recap.me;

  if (me && me.activityCount === 0) {
    slides.push({
      key: "you-none",
      accent: TURQUOISE,
      content: (
        <Statement
          lead="This one didn't make it into your logbook"
          big="0 workouts"
          body="Life happens. Every challenge is a fresh start, and the next one is yours."
        />
      ),
    });
  } else if (me) {
    slides.push(
      {
        key: "you-time",
        accent: TURQUOISE,
        content: (
          <Statement
            lead="You trained for"
            big={formatMinutesLong(me.totalMinutes)}
            body={`across ${me.activityCount} ${me.activityCount === 1 ? "workout" : "workouts"}. That's time you made for yourself. Be proud of it.`}
          />
        ),
      },
      {
        key: "you-days",
        accent: SUN,
        content: <ConsistencySlide challenge={challenge} recap={recap} me={me} />,
      }
    );
    if (me.longestActivity) {
      slides.push({
        key: "you-longest",
        accent: MAGENTA,
        content: (
          <Statement
            lead="Your longest workout"
            big={formatMinutesLong(me.longestActivity.minutes)}
            body={`“${me.longestActivity.name}” on ${formatDay(me.longestActivity.date)}. That one deserves a mention.`}
          />
        ),
      });
    }
    const typeSlide = typeSpecificSlide(challenge, me);
    if (typeSlide) slides.push(typeSlide);
    slides.push({
      key: "you-finish",
      accent: VIOLET,
      content: (
        <Statement
          lead="You finished"
          big={`#${me.rank}`}
          body={`of ${recap.memberCount}, with ${me.scoreLabel}. ${finishLine(me.rank)}`}
        />
      ),
    });
  }

  const highlightAccents = [ROSE, BLUE, EMERALD, SUN, CORAL, TURQUOISE, MAGENTA, VIOLET];
  recap.highlights.forEach((highlight, i) => {
    slides.push({
      key: `highlight-${highlight.kind}`,
      accent: highlightAccents[i % highlightAccents.length],
      content: <HighlightSlide highlight={highlight} viewerUid={me?.uid} />,
    });
  });

  if (recap.members.length > 0) {
    slides.push({
      key: "podium",
      accent: SUN,
      content: <PodiumSlide members={recap.members.slice(0, 3)} />,
    });
  }

  slides.push({
    key: "closing",
    accent: CORAL,
    content: (
      <div className="flex flex-col gap-4">
        <p className="text-4xl font-bold leading-tight text-foreground">
          Well done, all of you.
        </p>
        <p className="text-xl text-muted">See you next challenge.</p>
      </div>
    ),
  });

  return slides;
}

function Statement({ lead, big, body }: { lead: string; big: string; body: string }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-medium text-muted">{lead}</p>
      <p className="text-6xl font-bold leading-none tabular-nums text-foreground">{big}</p>
      <p className="text-lg leading-snug text-foreground">{body}</p>
    </div>
  );
}

function IntroSlide({ challenge, recap }: { challenge: Challenge; recap: ChallengeRecapData }) {
  const stats = [
    { value: String(recap.challengeDays), label: "days" },
    { value: String(recap.memberCount), label: recap.memberCount === 1 ? "person" : "people" },
    { value: String(recap.totalActivities), label: "workouts" },
    { value: formatMinutesLong(recap.totalMinutes), label: "trained together" },
  ];
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-5xl font-bold leading-[0.95] text-foreground">{challenge.name}</p>
        <p className="text-2xl font-light italic text-foreground">the recap.</p>
        <p className="text-sm text-muted">
          {formatDay(challenge.startDate)} to {formatDay(challenge.endDate)}{" "}
          {challenge.endDate.slice(0, 4)}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        {stats.map((stat) => (
          <div key={stat.label} className="flex flex-col-reverse">
            <dt className="text-sm text-muted">{stat.label}</dt>
            <dd className="text-3xl font-bold tabular-nums text-foreground">{stat.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function ConsistencySlide({
  challenge,
  recap,
  me,
}: {
  challenge: Challenge;
  recap: ChallengeRecapData;
  me: MemberRecap;
}) {
  const active = new Set(me.activeDates);
  const days = Array.from({ length: recap.challengeDays }, (_, i) => addDays(challenge.startDate, i));
  return (
    <div className="flex flex-col gap-5">
      <Statement
        lead="You showed up on"
        big={`${me.activeDays} ${me.activeDays === 1 ? "day" : "days"}`}
        body={`out of ${recap.challengeDays}. Your longest streak: ${me.longestStreak} ${me.longestStreak === 1 ? "day" : "days in a row"}. Showing up is the hardest part.`}
      />
      {/* One dot per challenge day, filled on active days (stated in the
          text above, so hidden from screen readers) */}
      <div className="grid grid-cols-10 gap-1.5" aria-hidden="true">
        {days.map((day) => (
          <span
            key={day}
            className={cn(
              "aspect-square rounded-full",
              active.has(day) ? "bg-foreground" : "bg-foreground/15"
            )}
          />
        ))}
      </div>
    </div>
  );
}

function typeSpecificSlide(challenge: Challenge, me: MemberRecap): Slide | null {
  const scoring = challengeScoring(challenge);
  if (scoring === "zone" && me.zone) {
    return {
      key: "you-zones",
      accent: EMERALD,
      content: <ZoneSlide challenge={challenge} me={me} />,
    };
  }
  if (scoring === "goal" && me.goal && challenge.goal) {
    const pct = me.goal.target > 0 ? Math.round((me.goal.total / me.goal.target) * 100) : 0;
    return {
      key: "you-goal",
      accent: EMERALD,
      content: (
        <Statement
          lead="Your total"
          big={me.scoreLabel}
          body={
            pct >= 100
              ? `Goal of ${formatGoal(challenge.goal)} reached. Nicely done.`
              : `That's ${pct}% of the ${formatGoal(challenge.goal)} goal. Every bit counted.`
          }
        />
      ),
    };
  }
  if (scoring === "variety" && me.kindsCollected) {
    const count = me.kindsCollected.length;
    return {
      key: "you-variety",
      accent: EMERALD,
      content: (
        <div className="flex flex-col gap-5">
          <Statement
            lead="You tried"
            big={`${count} ${count === 1 ? "sport" : "sports"}`}
            body="Variety keeps it fun, and you kept it varied."
          />
          {count > 0 && (
            <ul className="flex flex-wrap gap-2">
              {me.kindsCollected.map((label) => (
                <li
                  key={label}
                  className="rounded-full bg-foreground/10 px-3 py-1 text-sm text-foreground"
                >
                  {label}
                </li>
              ))}
            </ul>
          )}
        </div>
      ),
    };
  }
  return null;
}

function ZoneSlide({ challenge, me }: { challenge: Challenge; me: MemberRecap }) {
  const zone = me.zone!;
  const config = challenge.zoneConfig ?? DEFAULT_ZONE_CONFIG;
  const rows = [
    { label: "Z2", minutes: zone.minutes.z2, color: EMERALD },
    { label: "Z3", minutes: zone.minutes.z3, color: SUN },
    { label: "Z4", minutes: zone.minutes.z4, color: CORAL },
    { label: "Z5", minutes: zone.minutes.z5, color: ROSE },
  ];
  const max = Math.max(1, ...rows.map((r) => r.minutes));
  const low = Math.round(config.bonus.low * 100);
  const high = Math.round(config.bonus.high * 100);
  return (
    <div className="flex flex-col gap-5">
      <p className="text-xl font-medium text-muted">Your zone mix</p>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3">
            <span className="w-7 text-sm font-semibold text-foreground">{row.label}</span>
            <span className="h-3 flex-1 overflow-hidden rounded-full bg-foreground/10">
              <span
                className="block h-full rounded-full"
                style={{ width: `${(row.minutes / max) * 100}%`, backgroundColor: row.color }}
              />
            </span>
            <span className="w-16 text-right text-sm tabular-nums text-foreground">
              {formatMinutesLong(row.minutes)}
            </span>
          </li>
        ))}
      </ul>
      {zone.lowIntensityPercent !== null && (
        <p className="text-lg leading-snug text-foreground">
          {zone.lowIntensityPercent}% low intensity.{" "}
          {zone.bonus
            ? `Right in the ${low}–${high}% band: you earned the ×${config.bonus.multiplier} bonus.`
            : `The bonus band was ${low}–${high}%. Something to aim for next time.`}
        </p>
      )}
    </div>
  );
}

const HIGHLIGHT_COPY: Record<
  Highlight["kind"],
  { title: string; value: (v: number) => string; line: string }
> = {
  "most-time": { title: "Most time trained", value: formatMinutesLong, line: "Pure time on feet." },
  "most-consistent": {
    title: "Most consistent",
    value: (v) => `${v} active ${v === 1 ? "day" : "days"}`,
    line: "Showed up again and again.",
  },
  "longest-streak": {
    title: "Longest streak",
    value: (v) => `${v} ${v === 1 ? "day" : "days"} in a row`,
    line: "Not a single day off.",
  },
  "longest-session": {
    title: "Longest single workout",
    value: formatMinutesLong,
    line: "Went long and kept going.",
  },
  "most-z2": {
    title: "Endurance engine",
    value: (v) => `${formatMinutesLong(v)} in Z2`,
    line: "Built the aerobic base, minute by easy minute.",
  },
  "most-intense": {
    title: "Highest intensity",
    value: (v) => `${formatMinutesLong(v)} in Z4 + Z5`,
    line: "Not afraid of the red zone.",
  },
  "most-distance": {
    title: "Furthest distance",
    value: (v) => `${v.toFixed(1)} km`,
    line: "Covered the most ground.",
  },
  "most-kinds": {
    title: "Most variety",
    value: (v) => `${v} different ${v === 1 ? "sport" : "sports"}`,
    line: "Tried a bit of everything.",
  },
};

function HighlightSlide({
  highlight,
  viewerUid,
}: {
  highlight: Highlight;
  viewerUid: string | undefined;
}) {
  const copy = HIGHLIGHT_COPY[highlight.kind];
  const names = joinNames(highlight.winners.map((w) => w.displayName));
  const viewerWon = highlight.winners.some((w) => w.uid === viewerUid);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-medium text-muted">{copy.title}</p>
      <p className="text-5xl font-bold leading-[1.05] text-foreground">{names}</p>
      <p className="text-2xl font-semibold tabular-nums text-foreground">
        {copy.value(highlight.value)}
      </p>
      <p className="text-lg text-foreground">{copy.line}</p>
      {viewerWon && (
        <p className="mt-2 self-start rounded-full bg-foreground px-3 py-1 text-sm font-semibold text-background">
          That&apos;s you!
        </p>
      )}
    </div>
  );
}

function PodiumSlide({ members }: { members: MemberRecap[] }) {
  // Visual order 2nd, 1st, 3rd, like a real podium; list order stays
  // 1st, 2nd, 3rd for screen readers.
  const heights = ["h-40", "h-28", "h-20"];
  const colors = [SUN, TURQUOISE, CORAL];
  const visualOrder = ["order-2", "order-1", "order-3"];
  return (
    <div className="flex flex-col gap-6">
      <p className="text-xl font-medium text-muted">The podium</p>
      <ol className="flex items-end gap-3">
        {members.map((m, i) => (
          <li key={m.uid} className={cn("flex flex-1 flex-col items-center gap-2", visualOrder[i])}>
            <span className="text-center text-base font-bold leading-tight text-foreground">
              {m.displayName}
            </span>
            <span className="text-xs tabular-nums text-muted">{m.scoreLabel}</span>
            <span
              className={cn(
                "flex w-full items-start justify-center rounded-t-xl pt-2 text-lg font-bold text-background",
                heights[i]
              )}
              style={{ backgroundColor: colors[i] }}
            >
              <span className="sr-only">Place </span>
              {i + 1}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function finishLine(rank: number): string {
  if (rank === 1) return "Nobody did more. Congratulations, champion.";
  if (rank <= 3) return "A podium finish. Well earned.";
  return "Every minute counted, and you were part of it.";
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "13 Jun" from YYYY-MM-DD, without timezone shifts */
function formatDay(date: string): string {
  const [, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]}`;
}

function addDays(date: string, offset: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}
