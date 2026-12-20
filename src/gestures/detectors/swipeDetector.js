/**
 * swipeDetector.js
 * Detects a fast horizontal hand movement.
 *
 * Rule: within the last ~300 ms, the wrist moved more than 25% of the frame
 * width sideways while moving only a little up/down. After a swipe there is
 * an 800 ms cooldown (one swipe = one slide), and a longer one for the
 * opposite direction, because after swiping right people naturally bring
 * their hand back to the left.
 *
 * DIRECTION: the camera image we analyse is NOT mirrored. When you move your
 * hand to YOUR right, it moves to the LEFT of the raw image (x decreases).
 * We flip it here so the events are from the presenter's point of view:
 *   SWIPE_RIGHT = hand moved to the presenter's right → next slide
 *   SWIPE_LEFT  = hand moved to the presenter's left  → previous slide
 */
import { CONFIG } from '../../core/config.js';

export function createSwipeDetector(emit) {
  const cfg = CONFIG.gestures.swipe;
  const history = []; // recent wrist positions: { t, x, y }
  let lastSwipe = { t: -Infinity, direction: null };
  let lastDx = 0;
  let lastDy = 0;
  let lastT = 0;

  /** Forget the movement history (e.g. while pinching or after a swipe). */
  function clear() {
    history.length = 0;
    lastDx = 0;
    lastDy = 0;
  }

  /**
   * Feed one frame. `allowed` is false while pinching/pointing/paused.
   * Emits SWIPE_LEFT / SWIPE_RIGHT and returns the direction, or null.
   */
  function update(frame, allowed) {
    lastT = frame.t;
    if (!allowed || !frame.shape || frame.jumped) {
      clear();
      return null;
    }

    const { t } = frame;
    const { x, y } = frame.shape.wrist;
    history.push({ t, x, y });
    while (history.length > 0 && t - history[0].t > cfg.windowMs) history.shift();
    if (history.length < 3) return null;

    const oldest = history[0];
    lastDx = oldest.x - x; // presenter's point of view: positive = to their right
    lastDy = y - oldest.y;

    if (Math.abs(lastDx) < cfg.minDistance) return null;
    if (Math.abs(lastDy) > cfg.maxVertical) return null;
    if (Math.abs(lastDy) > Math.abs(lastDx) * cfg.maxVerticalRatio) return null;

    const direction = lastDx > 0 ? 'RIGHT' : 'LEFT';
    const isOpposite = lastSwipe.direction !== null && direction !== lastSwipe.direction;
    const cooldown = isOpposite ? cfg.oppositeCooldownMs : cfg.cooldownMs;
    if (t - lastSwipe.t < cooldown) return null;

    lastSwipe = { t, direction };
    emit(`SWIPE_${direction}`, { dx: lastDx, dy: lastDy });
    clear();
    return direction;
  }

  return {
    update,
    reset: clear,
    /** Numbers for the debug panel. */
    debug: () => ({
      dx: lastDx,
      dy: lastDy,
      cooldownLeft: Math.max(0, cfg.cooldownMs - (lastT - lastSwipe.t)),
    }),
  };
}
