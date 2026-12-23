export const DEFAULT_AFTER_AUTH = "/challenges";

// Never a real host; only used to see where the browser would resolve to.
const PROBE_ORIGIN = "https://same-site.invalid";

/**
 * Sanitizes the ?next= redirect target used by the login/register pages.
 * Only same-site absolute paths are allowed — anything else (full URLs,
 * protocol-relative //host, empty) falls back to the default, so the
 * param can't be abused as an open redirect.
 *
 * Checked by parsing, not by prefix alone: browsers read "/\host" and
 * "/<tab>/host" as "//host", which a startsWith("//") test lets through.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/")) return DEFAULT_AFTER_AUTH;
  let url: URL;
  try {
    url = new URL(raw, PROBE_ORIGIN);
  } catch {
    return DEFAULT_AFTER_AUTH;
  }
  // The second test catches paths that only become "//host" once resolved
  if (url.origin !== PROBE_ORIGIN || url.pathname.startsWith("//")) {
    return DEFAULT_AFTER_AUTH;
  }
  return `${url.pathname}${url.search}${url.hash}`;
}
