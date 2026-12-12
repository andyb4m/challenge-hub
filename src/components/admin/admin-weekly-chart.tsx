import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDayShort } from "@/lib/format";

// Hand-rolled SVG, no charting dependency — matches ProgressChart's approach.
const WIDTH = 640;
const HEIGHT = 220;
const PADDING = { top: 16, right: 12, bottom: 28, left: 28 };
const PLOT_WIDTH = WIDTH - PADDING.left - PADDING.right;
const PLOT_HEIGHT = HEIGHT - PADDING.top - PADDING.bottom;
const Y_TICKS = 3;
// Neutral: the accent is reserved for primary actions and "you" (see
// ui-conventions.md). Same chart tokens as ProgressChart.
const LINE_COLOR = "#E8EAF2"; // foreground
const GRID_COLOR = "#292C3F"; // line
const LABEL_COLOR = "#8A90A8"; // faint

export function AdminWeeklyChart({
  data,
}: {
  data: { weekStart: string; count: number }[];
}) {
  const maxY = Math.max(1, ...data.map((d) => d.count));
  const x = (i: number) => PADDING.left + (i / (data.length - 1)) * PLOT_WIDTH;
  const y = (value: number) => PADDING.top + PLOT_HEIGHT - (value / maxY) * PLOT_HEIGHT;

  const linePoints = data.map((d, i) => `${x(i)},${y(d.count)}`).join(" ");
  const areaPoints = `${x(0)},${y(0)} ${linePoints} ${x(data.length - 1)},${y(0)}`;

  const yTickValues = Array.from({ length: Y_TICKS + 1 }, (_, i) =>
    Math.round((maxY / Y_TICKS) * i)
  );

  // Subsample x-axis labels so 8 weeks of "23 Nov" text doesn't overlap.
  const xLabelCount = Math.min(data.length, 4);
  const xLabelIndices = Array.from({ length: xLabelCount }, (_, i) =>
    Math.round((i / Math.max(xLabelCount - 1, 1)) * (data.length - 1))
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity, last 8 weeks</CardTitle>
      </CardHeader>
      <CardContent>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full"
          role="img"
          aria-label="Activities logged per week, over the last 8 weeks"
        >
          {yTickValues.map((value) => (
            <g key={value}>
              <line
                x1={PADDING.left}
                x2={WIDTH - PADDING.right}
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
                fontSize={10}
                fill={LABEL_COLOR}
              >
                {value}
              </text>
            </g>
          ))}

          {xLabelIndices.map((i) => (
            <text
              key={data[i].weekStart}
              x={x(i)}
              y={HEIGHT - 8}
              // Edge labels anchor inward so they aren't clipped
              textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}
              fontSize={10}
              fill={LABEL_COLOR}
            >
              {formatDayShort(data[i].weekStart)}
            </text>
          ))}

          <polygon points={areaPoints} fill={LINE_COLOR} fillOpacity={0.06} />
          <polyline
            points={linePoints}
            fill="none"
            stroke={LINE_COLOR}
            strokeWidth={1.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </CardContent>
    </Card>
  );
}
