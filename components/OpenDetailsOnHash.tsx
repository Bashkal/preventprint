"use client";

import { useEffect } from "react";

/**
 * The six sections of a blueprint page are <details> accordions. This opens the one a link points to
 * (e.g. "#application_code" from a build step, or a deep link) and opens all of them before printing,
 * so a printed page has the full text.
 */
export function OpenDetailsOnHash() {
  useEffect(() => {
    const openTarget = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      const details = target?.closest("details");
      if (target && details && !details.open) {
        details.open = true;
        target.scrollIntoView();
      }
    };
    const openAll = () => document.querySelectorAll("details").forEach((d) => (d.open = true));
    openTarget();
    window.addEventListener("hashchange", openTarget);
    window.addEventListener("beforeprint", openAll);
    return () => {
      window.removeEventListener("hashchange", openTarget);
      window.removeEventListener("beforeprint", openAll);
    };
  }, []);
  return null;
}
