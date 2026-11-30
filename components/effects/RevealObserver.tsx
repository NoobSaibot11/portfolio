"use client";

import { useEffect } from "react";

/**
 * One observer for the whole page: when an element marked data-reveal scrolls into view
 * it gets data-inview, which starts its CSS entrance (fade/rise, or word-by-word for
 * split headings). Hidden states only apply when JS runs (html.js), so nothing is ever
 * stuck invisible without it.
 */
export function RevealObserver() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-inview", "");
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
