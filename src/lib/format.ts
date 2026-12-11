/**
 * One display format app-wide (English): "10 h 45 min", "23 Nov",
 * "1 Oct – 30 Nov". Points keep formatScore's existing format
 * (src/lib/challenges/scoring.ts). Dates are read from their YYYY-MM-DD
 * part, never through Date + local time, so a date never shifts a day
 * in a different timezone.
 */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Zone and training time: "10 h 45 min", "10 h", "45 min". Never "645m",
 * which reads as metres.
 */
export function formatZoneTime(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

function parts(date: string): { year: number; month: number; day: number } {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  return { year, month, day };
}

/** "23 Nov" from YYYY-MM-DD or a full ISO timestamp */
export function formatDayShort(date: string): string {
  const { month, day } = parts(date);
  return `${day} ${MONTHS[month - 1]}`;
}

/**
 * "1 Oct – 30 Nov"; years appear only when the range crosses one
 * ("28 Dec 2026 – 3 Jan 2027").
 */
export function formatDateRange(start: string, end: string): string {
  const a = parts(start);
  const b = parts(end);
  if (a.year === b.year) return `${formatDayShort(start)} – ${formatDayShort(end)}`;
  return `${formatDayShort(start)} ${a.year} – ${formatDayShort(end)} ${b.year}`;
}
