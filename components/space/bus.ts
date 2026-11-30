/**
 * A tiny message bus between the client pieces of the space experience: the canvas
 * controller publishes loading progress and per-frame flight data; the loader and the
 * flight map subscribe. Kept here (not in the lazily loaded 3D code) so it's always shared.
 */

type Listener<T> = (value: T) => void;

function channel<T>() {
  const listeners = new Set<Listener<T>>();
  let last: T | undefined;
  return {
    emit(value: T) {
      last = value;
      listeners.forEach((l) => l(value));
    },
    /** Subscribes; replays the last value if there is one. Returns an unsubscribe function. */
    on(listener: Listener<T>) {
      listeners.add(listener);
      if (last !== undefined) listener(last);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type FrameInfo = {
  /** Continuous station index: 0 = first stop, 1 = second, ... */
  s: number;
  /** How fast the camera is moving, in stops per second. */
  speed: number;
  x: number;
  y: number;
  z: number;
};

export const spaceBus = {
  /** 0..1 while the 3D world loads. */
  progress: channel<number>(),
  /** Fired once: the world is ready (or failed, webgl: false). */
  ready: channel<{ webgl: boolean }>(),
  /** The loader is fading out: start the intro flight. */
  start: channel<true>(),
  /** Every few frames while flying. */
  frame: channel<FrameInfo>(),
};
