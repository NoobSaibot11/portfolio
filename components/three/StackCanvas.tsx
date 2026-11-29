"use client";

import { useEffect, useRef } from "react";
import type { StackDiagram } from "@/content";
import styles from "./StackCanvas.module.css";

/**
 * Holds the 3D stack diagram. three.js is loaded only in the browser, after the page has
 * rendered, so it never delays the text. If WebGL isn't available the space stays empty.
 */
export function StackCanvas({ diagram }: { diagram: StackDiagram }) {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;

    import("./stackScene")
      .then(({ createStackScene }) => {
        if (cancelled) return;
        dispose = createStackScene(stage, {
          layers: diagram.layers,
          ai: diagram.ai,
          classNames: {
            labels: styles.labels,
            label: styles.label,
            index: styles.index,
            name: styles.name,
            tech: styles.tech,
            visible: styles.visible,
            active: styles.active,
            ai: styles.ai,
          },
        });
        stage.dataset.ready = "true";
      })
      .catch(() => {
        // The diagram is decorative; the hero works without it.
      });

    return () => {
      cancelled = true;
      dispose?.();
      delete stage.dataset.ready;
    };
  }, [diagram]);

  const summary = [...diagram.layers, diagram.ai].map((l) => `${l.name}: ${l.tech}`).join("; ");

  return (
    <div className={styles.wrap}>
      <div ref={stageRef} className={styles.stage} role="img" aria-label={`3D diagram of the stack I work across. ${summary}`} />
      <p className={styles.hint} aria-hidden="true">
        <span className={styles.hintMouse}>Drag to rotate · hover a layer</span>
        <span className={styles.hintTouch}>Swipe sideways to rotate</span>
      </p>
    </div>
  );
}
