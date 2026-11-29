"use client";

import { useEffect, useRef } from "react";
import { createInteractiveGrid } from "./gridEffect";
import styles from "./InteractiveGrid.module.css";

type Props = {
  /** Square size in px. */
  cell?: number;
  /** Where the resting grid is strongest, as [x, y] fractions of the box. */
  focus?: [number, number];
  className?: string;
};

/**
 * Background grid that reacts to the mouse: lines bend toward the cursor and glow, the
 * squares it crosses light up and fade, and a click sends a ripple through it.
 * Fills its parent; the nearest `[data-grid-host]` ancestor provides the mouse events.
 */
export function InteractiveGrid({ cell = 56, focus = [0.7, 0.4], className }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fx, fy] = focus;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    return createInteractiveGrid(canvas, { cell, focus: [fx, fy] });
  }, [cell, fx, fy]);

  return <canvas ref={ref} className={`${styles.canvas} ${className ?? ""}`} aria-hidden="true" />;
}
