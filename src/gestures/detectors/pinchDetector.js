/**
 * pinchDetector.js
 * PINCH pose: thumb tip (4) touches index tip (8).
 *
 * Uses two thresholds (hysteresis): the pinch starts when the tips come
 * closer than `onDistance` and only ends when they move further apart than
 * `offDistance`. The gap between them stops the pen flickering on and off.
 *
 * Events:  PINCH_START → PINCH_MOVE {x, y} (every frame) → PINCH_END
 * x, y = smoothed midpoint between thumb and index tips (camera space 0–1).
 */
import { CONFIG } from '../../core/config.js';
import { createPointFilter } from '../smoothing.js';

export function createPinchDetector(emit) {
  const cfg = CONFIG.gestures.pinch;
  const filter = createPointFilter();
  let closed = false; // hysteresis memory: are the fingers currently "pinched"?

  return {
    name: 'PINCH',

    /** Called every frame (highest priority), so the hysteresis stays correct. */
    matches(shape) {
      const indexOk = shape.extension.index > cfg.minIndexExtension;
      const limit = closed ? cfg.offDistance : cfg.onDistance;
      closed = indexOk && shape.pinchDistance < limit;
      return closed;
    },

    /** Forget the hysteresis memory (hand lost or gestures paused). */
    resetHysteresis() {
      closed = false;
    },

    enter() {
      filter.reset();
      emit('PINCH_START');
    },

    update(frame) {
      if (frame.jumped) filter.reset();
      const { x, y } = filter.filter(frame.shape.pinchPoint, frame.t);
      emit('PINCH_MOVE', { x, y });
    },

    exit() {
      emit('PINCH_END');
    },
  };
}
