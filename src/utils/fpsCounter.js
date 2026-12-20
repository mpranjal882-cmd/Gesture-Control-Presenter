/**
 * fpsCounter.js
 * Measures frames per second as a rolling average over the last second.
 */

/** Create a counter. Call tick() once per processed frame; read fps(). */
export function createFpsCounter(windowMs = 1000) {
  const times = [];

  return {
    /** Record one frame at time `now` (ms, e.g. from performance.now()). */
    tick(now = performance.now()) {
      times.push(now);
      while (times.length > 0 && now - times[0] > windowMs) times.shift();
    },

    /** Average frames per second over the window. */
    fps() {
      if (times.length < 2) return 0;
      const span = times[times.length - 1] - times[0];
      return span > 0 ? ((times.length - 1) * 1000) / span : 0;
    },

    reset() {
      times.length = 0;
    },
  };
}
