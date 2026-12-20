/**
 * palmDetector.js
 * OPEN PALM held still for 1 second → "PALM_HOLD" (clear drawings).
 * All five fingers must be extended.
 *
 * Events:  HOLD_PROGRESS {gesture: 'PALM', progress 0–1} (every frame)
 *          PALM_HOLD (once, when the timer completes)
 *          HOLD_END {gesture: 'PALM', completed}
 */
import { CONFIG } from '../../core/config.js';
import { createHoldTimer } from '../holdTimer.js';
import { LONG_FINGERS, isExtended, isThumbOpen } from '../handShape.js';

export function createPalmDetector(emit) {
  const cfg = CONFIG.gestures.hold;
  const timer = createHoldTimer({ durationMs: cfg.durationMs, maxMovement: cfg.maxMovement });
  let progress = 0;

  return {
    name: 'PALM',

    matches(shape) {
      return LONG_FINGERS.every((finger) => isExtended(shape, finger)) && isThumbOpen(shape);
    },

    enter(frame) {
      timer.start(frame.t, frame.shape.wristScaled);
      progress = 0;
    },

    update(frame) {
      const result = timer.update(frame.t, frame.shape.wristScaled, frame.shape.size);
      progress = result.progress;
      emit('HOLD_PROGRESS', { gesture: 'PALM', progress });
      if (result.justFired) emit('PALM_HOLD');
    },

    exit() {
      emit('HOLD_END', { gesture: 'PALM', completed: timer.hasFired() });
      timer.reset();
      progress = 0;
    },

    /** A swipe happened: an open hand that just swiped is not "holding". */
    interrupt(t, shape) {
      if (timer.isRunning() && !timer.hasFired()) timer.start(t, shape?.wristScaled ?? null);
    },

    getProgress: () => progress,
  };
}
