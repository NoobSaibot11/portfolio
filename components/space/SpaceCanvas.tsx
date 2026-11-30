"use client";

import { useEffect, useRef } from "react";
import type { GlobeContent, ToolkitShape } from "@/content";
import { JOURNEY } from "./journey";
import { spaceBus } from "./bus";
import type { World } from "./world";
import styles from "./SpaceCanvas.module.css";

type Props = {
  experienceNames: string[];
  morphShapes: ToolkitShape[];
  globe: GlobeContent;
};

/**
 * Fixed full-screen canvas behind the page, plus the logic that links the page to it:
 *
 * - Scroll → camera. Each section marked data-station="<id>" gets a "hold" zone (the
 *   middle of the section). While the viewport centre is inside it the camera stays at
 *   that station; between zones it flies to the next one.
 * - Toolkit steps (data-morph-step) → which constellation shape is showing.
 * - Experience cards (data-focus="<n>") → which planet is highlighted.
 * - Cursor → gentle camera drift and the constellation's push-away effect.
 *
 * three.js loads after the page has rendered; until then (or without WebGL) the CSS
 * starfield behind the page shows instead.
 */
export function SpaceCanvas({ experienceNames, morphShapes, globe }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    let world: World | null = null;
    let cancelled = false;
    let startRequested = false;
    spaceBus.progress.emit(0.12);

    /* ---------- Scroll → station index ---------- */
    type Hold = { start: number; end: number };
    let holds: Hold[] = [];
    let morphSteps: HTMLElement[] = [];
    let focusCards: HTMLElement[] = [];
    let captions: HTMLElement[] = [];

    const measure = () => {
      const vh = window.innerHeight;
      // Portrait / narrow: the 3D shows above the text at the start of each section, so
      // arrive as the section begins. Wide: arrive as its middle reaches the screen centre.
      const stacked = window.innerWidth / vh < 0.9 || window.innerWidth <= 640;
      holds = JOURNEY.map((stop, i) => {
        const el = document.querySelector<HTMLElement>(`[data-station="${stop.id}"]`);
        if (!el) return { start: i * vh, end: i * vh };
        const r = el.getBoundingClientRect();
        const top = r.top + window.scrollY;

        // Sections with steps or cards (Toolkit, Experience): arrive just before the first
        // one reaches the middle of the screen and stay until the last one has.
        const parts = el.querySelectorAll<HTMLElement>("[data-morph-step], [data-focus]");
        if (parts.length > 1) {
          const first = parts[0].getBoundingClientRect();
          const final = parts[parts.length - 1].getBoundingClientRect();
          const firstCentre = first.top + window.scrollY + first.height / 2;
          const lastCentre = final.top + window.scrollY + final.height / 2;
          const start = stacked ? top - vh * 0.25 : firstCentre - vh / 2 - vh * 0.25;
          return { start, end: Math.max(start, lastCentre - vh / 2) };
        }

        const start = stacked ? top - vh * 0.25 : top + r.height * 0.3 - vh / 2;
        const end = Math.max(start, stacked ? top + r.height * 0.55 - vh / 2 : top + r.height * 0.7 - vh / 2);
        return { start, end };
      });
      morphSteps = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-step]"));
      focusCards = Array.from(document.querySelectorAll<HTMLElement>("[data-focus]"));
      captions = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-caption]"));
    };

    const stationAt = (y: number) => {
      if (holds.length === 0) return 0;
      if (y <= holds[0].end) return 0;
      for (let i = 0; i < holds.length - 1; i++) {
        const a = holds[i];
        const b = holds[i + 1];
        if (y <= a.end) return i;
        if (y < b.start) return i + (y - a.end) / Math.max(1, b.start - a.end);
      }
      return holds.length - 1;
    };

    /** 0 while the first step is centred, 1 for the second, …; fractions in between. */
    const morphAt = () => {
      if (morphSteps.length === 0) return 0;
      const middle = window.innerHeight / 2;
      const centres = morphSteps.map((s) => {
        const r = s.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      if (middle <= centres[0]) return 0;
      for (let i = 0; i < centres.length - 1; i++) {
        if (middle < centres[i + 1]) return i + (middle - centres[i]) / (centres[i + 1] - centres[i]);
      }
      return centres.length - 1;
    };

    const focusAt = () => {
      const middle = window.innerHeight / 2;
      let best = 0;
      let bestDistance = Infinity;
      for (const card of focusCards) {
        const r = card.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - middle);
        if (d < bestDistance) {
          bestDistance = d;
          best = Number(card.dataset.focus ?? 0);
        }
      }
      return best;
    };

    let activeStep = -1;
    let frame = 0;
    const update = () => {
      frame = 0;
      const s = stationAt(window.scrollY);
      const m = morphAt();
      world?.setTarget(s);
      world?.setMorph(m);
      world?.setFocus(focusAt());
      // Highlight the Toolkit step that's showing, and update its caption
      const step = Math.round(m);
      if (step !== activeStep) {
        activeStep = step;
        morphSteps.forEach((el, i) => el.toggleAttribute("data-active", i === step));
        const name = morphSteps[step]?.dataset.morphName ?? "";
        captions.forEach((c) => {
          c.textContent = `${String(step + 1).padStart(2, "0")} / ${String(morphSteps.length).padStart(2, "0")}  ${name}`;
        });
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const onResize = () => {
      measure();
      onScroll();
    };

    measure();
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    // Layout can shift as fonts and media load; re-measure when the page size changes.
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(document.body);

    /* ---------- Cursor ---------- */
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      world?.setPointer((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1, true);
    };
    const onLeave = () => world?.setPointer(0, 0, false);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    /* ---------- Load the 3D world ---------- */
    const offStart = spaceBus.start.on(() => {
      startRequested = true;
      world?.start();
    });

    (async () => {
      try {
        const fontsReady = document.fonts?.ready ?? Promise.resolve();
        const [{ createWorld }] = await Promise.all([
          import("./world"),
          Promise.race([fontsReady, new Promise((r) => setTimeout(r, 1500))]),
        ]);
        if (cancelled) return;
        spaceBus.progress.emit(0.6);
        await new Promise((r) => requestAnimationFrame(r));
        if (cancelled) return;
        world = createWorld(container, {
          experienceNames,
          morphShapes,
          places: globe,
          onFrame: (info) => spaceBus.frame.emit(info),
        });
        if (!world) {
          spaceBus.ready.emit({ webgl: false });
          return;
        }
        spaceBus.progress.emit(0.9);
        update();
        if (startRequested) world.start();
        // Let a couple of frames render before revealing it
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (cancelled) return;
            container.dataset.ready = "true";
            spaceBus.progress.emit(1);
            spaceBus.ready.emit({ webgl: true });
          }),
        );
      } catch {
        spaceBus.ready.emit({ webgl: false });
      }
    })();

    return () => {
      cancelled = true;
      offStart();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      world?.dispose();
      world = null;
      delete container.dataset.ready;
    };
  }, [experienceNames, morphShapes, globe]);

  return <div ref={ref} className={styles.canvas} aria-hidden="true" />;
}
