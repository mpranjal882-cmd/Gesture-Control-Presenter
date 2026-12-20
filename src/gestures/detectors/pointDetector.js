/**
 * pointDetector.js
 * POINT pose: only the index finger is straight (thumb is ignored, because
 * people point both with the thumb tucked in and sticking out).
 *
 * Events:  POINT_START → POINT_MOVE {x, y} (every frame) → POINT_END
 * x, y are the smoothed index fingertip in camera space (0–1, not mirrored).
 */
import { CONFIG } from '../../core/config.js';
import { isExtended } from '../handShape.js';
import { createPointFilter } from '../smoothing.js';

export function createPointDetector(emit) {
  const cfg = CONFIG.gestures.point;
  const filter = createPointFilter();

  return {
    name: 'POINT',

    /** Index straight, middle/ring/pinky folded. */
    matches(shape) {
      return (
        isExtended(shape, 'index') &&
        shape.extension.middle < cfg.othersMax &&
        shape.extension.ring < cfg.othersMax &&
        shape.extension.pinky < cfg.othersMax
      );
    },

    enter() {
      filter.reset();
      emit('POINT_START');
    },

    update(frame) {
      if (frame.jumped) filter.reset(); // different hand: don't glide across
      const { x, y } = filter.filter(frame.shape.indexTip, frame.t);
      emit('POINT_MOVE', { x, y });
    },

    exit() {
      emit('POINT_END');
    },
  };
}
