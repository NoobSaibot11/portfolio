"use client";

import { useEffect, useRef, useState } from "react";
import { spaceBus } from "@/components/space/bus";
import styles from "./Loader.module.css";

const MIN_SHOW_MS = 1100;
const GIVE_UP_MS = 8000;

/**
 * Full-screen intro while the 3D world loads: a counter and a progress line that follow
 * the real loading progress. When the world is ready it fades out and tells the world to
 * start its intro flight. Shown only when JavaScript runs (see the .js rule in CSS).
 */
export function Loader({ name }: { name: string }) {
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const countRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shownAt = performance.now();
    let shown = 0;
    let target = 0;
    let raf = 0;
    let finished = false;

    // Count smoothly toward the real progress
    const tick = () => {
      shown += (target - shown) * 0.12;
      if (target - shown < 0.002) shown = target;
      const pct = Math.round(shown * 100);
      if (countRef.current) countRef.current.textContent = String(pct).padStart(3, "0");
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    const finish = () => {
      if (finished) return;
      finished = true;
      target = 1;
      const wait = reduce ? 0 : Math.max(0, MIN_SHOW_MS - (performance.now() - shownAt));
      setTimeout(() => {
        setDone(true);
        // Lets intro animations (like the hero headline) start now, not behind the loader
        document.documentElement.classList.add("ready");
        spaceBus.start.emit(true);
        setTimeout(() => setGone(true), reduce ? 0 : 900);
      }, wait);
    };

    const offProgress = spaceBus.progress.on((p) => {
      target = Math.max(target, p);
    });
    const offReady = spaceBus.ready.on(() => finish());
    const giveUp = setTimeout(finish, GIVE_UP_MS);

    return () => {
      cancelAnimationFrame(raf);
      offProgress();
      offReady();
      clearTimeout(giveUp);
    };
  }, []);

  if (gone) return null;

  return (
    <div className={styles.loader} data-done={done ? "" : undefined} aria-hidden="true">
      <div className={styles.center}>
        <p className={styles.name}>{name}</p>
        <p className={styles.status}>
          <span className={styles.label}>Plotting course</span>
          <span ref={countRef} className={styles.count}>
            000
          </span>
        </p>
        <span className={styles.track}>
          <span ref={barRef} className={styles.bar} />
        </span>
      </div>
    </div>
  );
}
