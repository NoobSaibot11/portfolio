"use client";

import { useEffect, useRef, useState } from "react";
import type { SkillGroup } from "@/content";
import { ChipList } from "@/components/ui/ChipList";
import type { ParticleMorph } from "@/components/three/particleMorph";
import styles from "./Toolkit.module.css";

/**
 * Skill groups that scroll past a pinned particle canvas. The particles morph into each
 * group's shape as its text reaches the middle of the screen.
 */
export function ToolkitSteps({ groups }: { groups: SkillGroup[] }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const stage = stageRef.current;
    const list = listRef.current;
    if (!stage || !list) return;
    const steps = Array.from(list.children) as HTMLElement[];
    const stacked = window.matchMedia("(max-width: 900px)");
    let scene: ParticleMorph | undefined;
    let cancelled = false;
    let loading = false;
    let frame = 0;

    /** 0 while the first step is centred, 1 for the second, ...; fractions in between. */
    const progress = () => {
      // Phones and tablets pin the canvas on top, so measure from the middle of the space below it.
      const top = stacked.matches ? Math.max(0, stage.getBoundingClientRect().bottom) : 0;
      const middle = (top + window.innerHeight) / 2;
      const centres = steps.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (middle <= centres[0]) return 0;
      for (let i = 0; i < centres.length - 1; i++) {
        if (middle < centres[i + 1]) return i + (middle - centres[i]) / (centres[i + 1] - centres[i]);
      }
      return centres.length - 1;
    };

    const update = () => {
      frame = 0;
      const p = progress();
      scene?.setProgress(p);
      setActive(Math.round(p));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    // Load three.js and build the particles only when the section gets close.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || loading) return;
        loading = true;
        import("@/components/three/particleMorph")
          .then(({ createParticleMorph }) => {
            if (cancelled) return;
            scene = createParticleMorph(stage, { shapes: groups.map((g) => g.shape) });
            scene.setProgress(progress());
            stage.dataset.ready = "true";
          })
          .catch(() => {
            // Decorative only; the list works without it.
          });
      },
      { rootMargin: "800px 0px" },
    );
    near.observe(list);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();

    return () => {
      cancelled = true;
      near.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      scene?.dispose();
      delete stage.dataset.ready;
    };
  }, [groups]);

  const total = String(groups.length).padStart(2, "0");

  return (
    <div className={styles.layout}>
      <div className={styles.stageWrap} aria-hidden="true">
        <div ref={stageRef} className={styles.stage} />
        <div className={styles.caption}>
          <span className={styles.captionIndex}>
            {String(active + 1).padStart(2, "0")} / {total}
          </span>
          <span className={styles.captionName}>{groups[active]?.group}</span>
          <span className={styles.progress}>
            <span style={{ width: `${((active + 1) / groups.length) * 100}%` }} />
          </span>
        </div>
      </div>

      <ol ref={listRef} className={styles.steps}>
        {groups.map((g, i) => (
          <li key={g.group} className={styles.step} data-active={i === active ? "" : undefined}>
            <p className={styles.stepIndex}>{String(i + 1).padStart(2, "0")}</p>
            <h3>{g.group}</h3>
            <p className={styles.blurb}>{g.blurb}</p>
            <ChipList items={g.items} label={g.group} />
          </li>
        ))}
      </ol>
    </div>
  );
}
