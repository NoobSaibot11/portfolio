"use client";

import { useEffect, useRef } from "react";
import type { GlobeContent } from "@/content";
import styles from "./GlobeCanvas.module.css";

/**
 * Holds the dotted globe. The scene (and the world map data) loads only when the globe
 * is about to scroll into view.
 */
export function GlobeCanvas({ globe }: { globe: GlobeContent }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = ref.current;
    if (!stage) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    let loading = false;

    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loading) return;
        loading = true;
        near.disconnect();
        import("./globeScene")
          .then(({ createGlobeScene }) => {
            if (cancelled) return;
            dispose = createGlobeScene(stage, {
              home: globe.home,
              links: globe.links,
              classNames: {
                labels: styles.labels,
                label: styles.label,
                name: styles.name,
                detail: styles.detail,
                home: styles.home,
                visible: styles.visible,
              },
            });
            stage.dataset.ready = "true";
          })
          .catch(() => {
            // Decorative only.
          });
      },
      { rootMargin: "800px 0px" },
    );
    near.observe(stage);

    return () => {
      cancelled = true;
      near.disconnect();
      dispose?.();
      delete stage.dataset.ready;
    };
  }, [globe]);

  const places = [globe.home, ...globe.links].map((p) => p.label).join(" and ");

  return (
    <div className={styles.wrap}>
      <div ref={ref} className={styles.stage} role="img" aria-label={`Globe linking ${places}`} />
      <p className={styles.hint} aria-hidden="true">
        Drag to spin
      </p>
    </div>
  );
}
