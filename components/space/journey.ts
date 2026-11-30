/**
 * The camera's flight plan: one stop per page section, in page order.
 * A section marks itself with data-station="<id>"; while it sits in the middle of the
 * screen the camera holds at that stop, and scrolling between sections flies the camera
 * along a smooth curve to the next one.
 */

export type StationId = "core" | "orbit" | "docs" | "stock" | "toolkit" | "galaxy" | "earth";

export type JourneyStop = {
  id: StationId;
  /** Shown in the flight map on the right of the screen. */
  label: string;
  /** Where the station's 3D object sits. */
  center: [number, number, number];
  /** Camera position relative to `center`. */
  offset: [number, number, number];
  /**
   * Sideways lens shift on wide screens, as a share of the width:
   * positive puts the object on the right (text goes left), negative on the left.
   */
  shift: number;
};

export const JOURNEY: JourneyStop[] = [
  { id: "core", label: "Core", center: [0, 0, 0], offset: [0, 2.2, 16], shift: 0.24 },
  { id: "orbit", label: "Experience", center: [-34, 8, -46], offset: [6, 9, 22], shift: -0.25 },
  { id: "docs", label: "Docs Assistant", center: [8, -6, -98], offset: [-4, 2.4, 12.5], shift: 0.25 },
  { id: "stock", label: "Stock Shop", center: [42, 4, -142], offset: [4, 2.4, 12.5], shift: -0.25 },
  { id: "toolkit", label: "Toolkit", center: [10, 14, -198], offset: [0, 0.4, 13], shift: 0.28 },
  { id: "galaxy", label: "About", center: [-34, -6, -252], offset: [-2, 15, 25], shift: -0.24 },
  { id: "earth", label: "Contact", center: [0, 0, -312], offset: [0, 0.8, 14], shift: 0.27 },
];

export const stationIndex = (id: StationId) => JOURNEY.findIndex((s) => s.id === id);
