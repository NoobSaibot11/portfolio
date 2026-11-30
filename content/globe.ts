// Places on the dotted globe in the Contact section.
// The client's exact city isn't named; the arc goes to the middle of the US.

import type { GlobeContent } from "./types";

export const globe: GlobeContent = {
  home: { label: "Pune, India", detail: "UTC+5:30", lat: 18.52, lon: 73.86 },
  links: [{ label: "US client", detail: "Smart-energy apps", lat: 39.5, lon: -98.35 }],
};
