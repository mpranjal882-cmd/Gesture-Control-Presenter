/**
 * zoomDetector.js
 * ZOOM pose: BOTH hands pinch at the same time. The distance between the two
 * pinches controls the zoom; the point between them is where you zoom into.
 *
 * It has the highest priority in the engine, so pinching with two hands
 * never draws. Uses the same pinch thresholds (with hysteresis) as drawing.
 *
 * Events:  ZOOM_START {center, distance}
 *          ZOOM_MOVE  {center, distance}  (every frame)
 *          ZOOM_END
 * center = smoothed midpoint of the two pinches (camera space 0–1, not mirrored)
 * distance = gap between the pinches (aspect-corrected units)
 */
import { CONFIG } from '../../core/config.js';
import { createPointFilter } from '../smoothing.js';

export function createZoomDetector(emit) {
  const cfg = CONFIG.gestures.pinch;
  const filters = [createPointFilter(), createPointFilter()];
  let active = false; // hysteresis memory: are both hands pinched?

  /**
   * The two biggest (closest) hands, ordered left→right in the image so the
   * same physical hand always uses the same smoothing filter.
   */
  function handPair(shapes) {
    if (shapes.length < 2) return null;
    const pair = [...shapes].sort((a, b) => b.size - a.size).slice(0, 2);
    return pair.sort((a, b) => a.wrist.x - b.wrist.x);
  }

  /** True if this hand is pinching (using the current hysteresis limit). */
  function isPinching(shape) {
    const limit = active ? cfg.offDistance : cfg.onDistance;
    return shape.extension.index > cfg.minIndexExtension && shape.pinchDistance < limit;
  }

  /** Smoothed centre and distance between the two pinch points. */
  function measure(frame) {
    const pair = handPair(frame.shapes);
    if (!pair) return null;
    const [a, b] = pair.map((shape, i) => filters[i].filter(shape.pinchPoint, frame.t));
    return {
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.max(Math.hypot((a.x - b.x) * frame.aspect, a.y - b.y), 1e-3),
    };
  }

  return {
    name: 'ZOOM',

    /** Called every frame with ALL hands (not just the main one). */
    matches(shapes) {
      const pair = handPair(shapes);
      active = pair !== null && pair.every(isPinching);
      return active;
    },

    resetHysteresis() {
      active = false;
    },

    enter(frame) {
      filters.forEach((f) => f.reset());
      const m = measure(frame);
      if (m) emit('ZOOM_START', m);
    },

    update(frame) {
      const m = measure(frame);
      if (m) emit('ZOOM_MOVE', m);
    },

    exit() {
      emit('ZOOM_END');
    },
  };
}
