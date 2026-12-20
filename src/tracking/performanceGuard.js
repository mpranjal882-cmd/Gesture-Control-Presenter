/**
 * performanceGuard.js
 * Watches the tracking FPS. If it stays below CONFIG.performance.lowFps for
 * a few seconds, it asks for the next lower camera resolution (smaller
 * frames = faster tracking). When even the lowest step is too slow it says
 * so once, so the presenter can close other apps or plug in the charger.
 */
import { CONFIG } from '../core/config.js';

/**
 * @param {object} callbacks
 * @param {(size: {width, height}, step: number) => Promise|void} callbacks.onLowFps
 *        lower the camera to `size` (may be async: the guard waits for it)
 * @param {() => void} [callbacks.onStillSlow] the lowest resolution is still too slow
 */
export function createPerformanceGuard({ onLowFps, onStillSlow }) {
  const { lowFps, lowForMs, warmupMs, resolutions } = CONFIG.performance;
  let step = 0; // index into `resolutions`
  let lowSince = null; // when the FPS first dropped below `lowFps`
  let ignoreUntil = null; // null = start a new warm-up on the next update
  let busy = false; // a resolution change is in progress
  let warnedStillSlow = false;

  // After the tab was hidden, the FPS window contains a gap: start over.
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      ignoreUntil = null;
      lowSince = null;
    });
  }

  /** Start fresh (camera (re)started at full resolution). */
  function reset() {
    step = 0;
    lowSince = null;
    ignoreUntil = null;
    busy = false;
    warnedStillSlow = false;
  }

  /**
   * Feed the current FPS on every frame.
   * @param {number} fps
   * @param {number} now ms timestamp (same clock every call)
   */
  function update(fps, now) {
    if (busy) return;
    if (ignoreUntil === null) ignoreUntil = now + warmupMs;
    if (now < ignoreUntil || fps >= lowFps) {
      lowSince = null;
      return;
    }
    lowSince ??= now;
    if (now - lowSince < lowForMs) return;
    lowSince = null;

    if (step >= resolutions.length - 1) {
      if (!warnedStillSlow) {
        warnedStillSlow = true;
        onStillSlow?.();
      }
      return;
    }

    step += 1;
    busy = true;
    Promise.resolve()
      .then(() => onLowFps(resolutions[step], step))
      .catch(() => {}) // the camera refused: just keep going as before
      .finally(() => {
        busy = false;
        ignoreUntil = null; // give the new resolution a fresh warm-up
      });
  }

  return { update, reset, getStep: () => step };
}
