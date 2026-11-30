"use client";

import { useEffect, useRef } from "react";
import { JOURNEY } from "@/components/space/journey";
import { spaceBus } from "@/components/space/bus";
import styles from "./FlightHud.module.css";

/**
 * The flight map: a track on the right with a stop for each section (click to fly
 * there) and a marker showing where the camera is, plus a small readout of the current
 * sector, coordinates and speed in the bottom-left corner. Desktop only.
 */
export function FlightHud() {
  const shipRef = useRef<HTMLSpanElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const sectorRef = useRef<HTMLSpanElement>(null);
  const coordsRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let active = -1;
    const last = JOURNEY.length - 1;
    return spaceBus.frame.on(({ s, speed, x, y, z }) => {
      if (shipRef.current) shipRef.current.style.top = `${(s / last) * 100}%`;
      const i = Math.round(s);
      if (i !== active) {
        active = i;
        listRef.current?.querySelectorAll("button").forEach((b, k) => b.toggleAttribute("data-active", k === i));
        if (sectorRef.current) {
          sectorRef.current.textContent = `Sector ${String(i + 1).padStart(2, "0")} · ${JOURNEY[i]?.label ?? ""}`;
        }
      }
      if (coordsRef.current) {
        coordsRef.current.textContent = `X ${x.toFixed(1)}  Y ${y.toFixed(1)}  Z ${z.toFixed(1)}`;
      }
      if (speedRef.current) speedRef.current.textContent = `${(speed * 0.31).toFixed(2)} c`;
    });
  }, []);

  const jump = (id: string) => {
    const el = document.querySelector<HTMLElement>(`[data-station="${id}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = r.top + window.scrollY + r.height / 2 - window.innerHeight / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <>
      <nav className={styles.map} aria-label="Journey map">
        <ol ref={listRef} className={styles.track}>
          {JOURNEY.map((stop) => (
            <li key={stop.id}>
              <button type="button" onClick={() => jump(stop.id)}>
                <span className={styles.name}>{stop.label}</span>
                <span className={styles.dot} aria-hidden="true" />
              </button>
            </li>
          ))}
          <span ref={shipRef} className={styles.ship} aria-hidden="true" />
        </ol>
      </nav>

      <div className={styles.readout} aria-hidden="true">
        <span ref={sectorRef} className={styles.sector}>
          Sector 01 · Core
        </span>
        <span ref={coordsRef}>X 0.0 Y 1.4 Z 11.0</span>
        <span>
          Velocity <span ref={speedRef}>0.00 c</span>
        </span>
      </div>
    </>
  );
}
