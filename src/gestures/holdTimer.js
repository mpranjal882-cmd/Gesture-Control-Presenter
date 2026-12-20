/**
 * holdTimer.js
 * Reusable "hold this pose for N ms" timer, used by the open-palm and fist
 * gestures. It reports progress from 0 to 1 (for the UI ring), fires once,
 * and restarts if the hand drifts too far (so a moving hand never counts
 * as "holding").
 */

/**
 * @param {object} options
 * @param {number} options.durationMs   how long the pose must be held
 * @param {number} [options.maxMovement] allowed drift, in the same units as
 *                                       `distance / scale` in update()
 */
export function createHoldTimer({ durationMs, maxMovement = Infinity }) {
  let startTime = null;
  let anchor = null;
  let fired = false;

  /** Begin timing at time `t` with the hand at `position`. */
  function start(t, position = null) {
    startTime = t;
    anchor = position;
    fired = false;
  }

  /** Stop and forget everything. */
  function reset() {
    startTime = null;
    anchor = null;
    fired = false;
  }

  /**
   * Advance the timer.
   * @param {number} t           current time (ms)
   * @param {{x,y}} [position]   current hand position (for the drift check)
   * @param {number} [scale]     divides the drift (e.g. hand size)
   * @returns {{ progress: number, justFired: boolean }}
   */
  function update(t, position = null, scale = 1) {
    if (startTime === null) return { progress: 0, justFired: false };
    if (fired) return { progress: 1, justFired: false };

    // Moved too much? Start counting again from here.
    if (position && anchor) {
      const drift = Math.hypot(position.x - anchor.x, position.y - anchor.y) / scale;
      if (drift > maxMovement) start(t, position);
    }

    const progress = Math.min(1, Math.max(0, (t - startTime) / durationMs));
    if (progress >= 1) {
      fired = true;
      return { progress: 1, justFired: true };
    }
    return { progress, justFired: false };
  }

  return {
    start,
    reset,
    update,
    isRunning: () => startTime !== null,
    hasFired: () => fired,
  };
}
