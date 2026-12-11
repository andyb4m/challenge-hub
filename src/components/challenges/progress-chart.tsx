"use client";

import { useEffect, useRef, useState } from "react";
import {
  niceYTicks,
  type ZoneProgressChartData,
} from "@/lib/challenges/progress-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatDayShort } from "@/lib/format";

// Colour carries only "you" (the accent) and "the leader" (light text
// colour); everyone else is the same grey. Teal is reserved for the bonus
// range, so it isn't used here. Grey lines keep a dash pattern each
// (solid / dashed / dotted) as their non-colour cue (WCAG 1.4.1).
const ME_COLOR = "#F0A35E";
const LEADER_COLOR = "#E8EAF2";
const OTHER_COLOR = "#646A82";
const SERIES_DASHES = [undefined, "6 4", "1 4"];
const GRID_COLOR = "#292C3F";
const LABEL_COLOR = "#8A90A8";

// The viewBox width tracks the rendered width, so 1 SVG unit = 1 CSS px and
// labels render at LABEL_FONT_SIZE on every screen. A fixed 640-wide viewBox
// scaled down to a phone card shrank them to ~5px.
const DEFAULT_WIDTH = 640;
const HEIGHT = 280;
const PADDING = { top: 16, right: 16, bottom: 28, left: 36 };
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;
const Y_TICKS = 4;
const LABEL_FONT_SIZE = 11;
// Room each "23 Nov" x-axis label needs before the next one
const MIN_X_LABEL_SPACING = 64;

/**
 * Hand-rolled SVG line chart — no charting dependency, matches the
 * project's low-dependency ethos and the tiny data volume at this scale.
 */
export function ProgressChart({
  data,
  currentUid,
  bonusMultiplier,
}: {
  data: ZoneProgressChartData;
  currentUid?: string;
  /** The challenge's zone-rule multiplier, for the "before the bonus" note */
  bonusMultiplier?: number;
}) {
  const { dates, series } = data;
  const subtitle =
    bonusMultiplier !== undefined
      ? `Cumulative, before the ×${bonusMultiplier} bonus`
      : "Cumulative points per player";
  const [hiddenUids, setHiddenUids] = useState<Set<string>>(new Set());
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const svgRef = useRef<SVGSVGElement>(null);
  const hasChart = dates.length >= 2;

  // Re-attached when the chart first appears (the empty state renders no
  // svg to observe).
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const measured = Math.round(entry.contentRect.width);
      if (measured > 0) setWidth(measured);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasChart]);

  function toggleUid(uid: string) {
    setHiddenUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }

  if (!hasChart) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Progress over time</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted">
            Log activity on a few different days to see the chart fill in.
          </p>
        </CardContent>
      </Card>
    );
  }

  const visibleSeries = series.filter((s) => !hiddenUids.has(s.uid));
  // Scale to whatever's actually shown; fall back to everyone if the user
  // has hidden every line, so the axes don't collapse to nothing.
  const scaleSeries = visibleSeries.length > 0 ? visibleSeries : series;
  const yTickValues = niceYTicks(
    Math.max(0, ...scaleSeries.flatMap((s) => s.points)),
    Y_TICKS
  );
  const maxY = yTickValues.at(-1) ?? 1;
  const plotWidth = width - PADDING.left - PADDING.right;
  const x = (i: number) => PADDING.left + (i / (dates.length - 1)) * plotWidth;
  const y = (value: number) => PADDING.top + PLOT_HEIGHT - (value / maxY) * PLOT_HEIGHT;


  // Leader = highest final total on the chart (before the bonus, so it can
  // differ from the leaderboard's leader).
  const leaderUid = series.reduce<{ uid: string | null; total: number }>(
    (best, s) => ((s.points.at(-1) ?? 0) > best.total ? { uid: s.uid, total: s.points.at(-1) ?? 0 } : best),
    { uid: null, total: -1 }
  ).uid;
  function lineStyle(uid: string, index: number) {
    if (uid === currentUid) return { color: ME_COLOR, dash: undefined, width: 2.5 };
    return {
      color: uid === leaderUid ? LEADER_COLOR : OTHER_COLOR,
      dash: SERIES_DASHES[index % SERIES_DASHES.length],
      width: 2,
    };
  }
  // Draw order: everyone else, then the leader, then you on top
  const rank = (uid: string) => (uid === currentUid ? 2 : uid === leaderUid ? 1 : 0);
  const drawOrder = series
    .map((s, index) => ({ s, index }))
    .sort((a, b) => rank(a.s.uid) - rank(b.s.uid));
  const legend = series
    .map((s, index) => ({ s, index }))
    .sort((a, b) => (b.s.points.at(-1) ?? 0) - (a.s.points.at(-1) ?? 0));

  const xLabelCount = Math.min(
    dates.length,
    5,
    Math.max(2, Math.floor(plotWidth / MIN_X_LABEL_SPACING))
  );
  const xLabelIndices = Array.from({ length: xLabelCount }, (_, i) =>
    Math.round((i / Math.max(xLabelCount - 1, 1)) * (dates.length - 1))
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Progress over time</CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        {visibleSeries.length === 0 && (
          <p className="mb-2 text-sm text-muted">
            All players are hidden — click a name below to show it again.
          </p>
        )}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label="Cumulative points over time, one line per player"
        >
          {yTickValues.map((value) => (
            <g key={value}>
              <line
                x1={PADDING.left}
                x2={width - PADDING.right}
                y1={y(value)}
                y2={y(value)}
                stroke={GRID_COLOR}
                strokeWidth={1}
              />
              <text
                x={PADDING.left - 6}
                y={y(value)}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={LABEL_FONT_SIZE}
                fill={LABEL_COLOR}
              >
                {value}
              </text>
            </g>
          ))}

          {xLabelIndices.map((i, labelIndex) => (
            <text
              key={i}
              x={x(i)}
              y={HEIGHT - 8}
              // Edge labels align inward so "30 Nov" can't run off the
              // right side (or "1 Oct" off the left)
              textAnchor={
                labelIndex === 0 ? "start" : labelIndex === xLabelIndices.length - 1 ? "end" : "middle"
              }
              fontSize={LABEL_FONT_SIZE}
              fill={LABEL_COLOR}
            >
              {formatDayShort(dates[i])}
            </text>
          ))}

          {drawOrder.map(({ s, index }) => {
            if (hiddenUids.has(s.uid)) return null;
            const style = lineStyle(s.uid, index);
            return (
              <polyline
                key={s.uid}
                points={s.points.map((p, i) => `${x(i)},${y(p)}`).join(" ")}
                fill="none"
                stroke={style.color}
                strokeDasharray={style.dash}
                strokeWidth={style.width}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* min-h-6 rows keep each toggle at the 24px target size (WCAG 2.5.8)
            even when names wrap onto several lines. The trailing total is
            the chart's data in text form. */}
        <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          {legend.map(({ s, index }) => {
            const hidden = hiddenUids.has(s.uid);
            const style = lineStyle(s.uid, index);
            return (
              <li key={s.uid}>
                <button
                  type="button"
                  onClick={() => toggleUid(s.uid)}
                  aria-pressed={!hidden}
                  className={cn(
                    "flex min-h-6 w-full items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    hidden ? "text-faint line-through" : s.uid === currentUid ? "text-foreground" : "text-muted"
                  )}
                >
                  <svg viewBox="0 0 16 8" className={cn("h-2 w-4 shrink-0", hidden && "opacity-40")} aria-hidden="true">
                    <line
                      x1={1}
                      x2={15}
                      y1={4}
                      y2={4}
                      stroke={style.color}
                      strokeDasharray={style.dash}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="min-w-0 flex-1 truncate">{s.displayName}</span>
                  <span className="shrink-0 text-faint">{(s.points.at(-1) ?? 0).toLocaleString()}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
