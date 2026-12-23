"use client";

import { useEffect, useState } from "react";

/** Links that should open the log form right away: /challenges/{id}#log */
export const LOG_HASH = "#log";

/**
 * Open state of a challenge's log form. Starts open when the page was
 * reached through a #log link (the home screen's "Log activity"), and
 * drops the hash so a reload doesn't reopen it.
 */
export function useLogFormOpen() {
  const [open, setOpen] = useState(
    () => typeof window !== "undefined" && window.location.hash === LOG_HASH
  );

  useEffect(() => {
    if (window.location.hash === LOG_HASH) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
  }, []);

  return [open, setOpen] as const;
}
