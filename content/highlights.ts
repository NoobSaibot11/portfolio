// Headline numbers shown in the About section. Each one comes from the résumé.

import type { Highlight } from "./types";

export const highlights: Highlight[] = [
  { value: 67, suffix: "%", label: "faster app start-up", detail: "36s → 12s on the Gen 2 energy app" },
  { value: 60, prefix: "~", label: "engineers taught", detail: "Next.js App Router training series" },
  { value: 98.3, decimals: 1, suffix: "%", label: "retrieval hit@5", detail: "Docs Assistant, 68-question eval" },
  { value: 80, suffix: "+", label: "production bugs fixed", detail: "across two Android + iOS apps" },
];
