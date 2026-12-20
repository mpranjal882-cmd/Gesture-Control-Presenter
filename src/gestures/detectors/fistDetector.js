/**
 * fistDetector.js
 * FIST held still for 1 second → "FIST_HOLD" (pause / resume gestures).
 * The four long fingers must be curled; the thumb is ignored (people make
 * fists with the thumb inside or outside).
 *
 * This is the ONLY gesture the engine still checks while paused, so the
 * presenter can always resume.
 *
 * Events:  HOLD_PROGRESS {gesture: 'FIST', progress 0–1} (every frame)
 *          FIST_HOLD (once, when the timer completes)
 *          HOLD_END {gesture: 'FIST', completed}
 */
import { CONFIG } from '../../core/config.js';
import { createHoldTimer } from '../holdTimer.js';
import { LONG_FINGERS, isCurled } from '../handShape.js';

export function createFistDetector(emit) {
  const cfg = CONFIG.gestures.hold;
  const timer = createHoldTimer({ durationMs: cfg.durationMs, maxMovement: cfg.maxMovement });
  let progress = 0;

  return {
    name: 'FIST',

    matches(shape) {
      return LONG_FINGERS.every((finger) => isCurled(shape, finger));
    },

    enter(frame) {
      timer.start(frame.t, frame.shape.wristScaled);
      progress = 0;
    },

    update(frame) {
      const result = timer.update(frame.t, frame.shape.wristScaled, frame.shape.size);
      progress = result.progress;
      emit('HOLD_PROGRESS', { gesture: 'FIST', progress });
      if (result.justFired) emit('FIST_HOLD');
    },

    exit() {
      emit('HOLD_END', { gesture: 'FIST', completed: timer.hasFired() });
      timer.reset();
      progress = 0;
    },

    /** A swipe happened: restart the hold so a swinging fist never fires. */
    interrupt(t, shape) {
      if (timer.isRunning() && !timer.hasFired()) timer.start(t, shape?.wristScaled ?? null);
    },

    getProgress: () => progress,
  };
}
