/**
 * smoothing.js
 * One-Euro filter: removes the small jitter of tracked fingertips without
 * adding noticeable lag.
 *  - When the finger is still, it smooths strongly → a steady laser dot.
 *  - When the finger moves fast, it smooths less → no "rubber band" delay.
 * Paper: Casiez et al., "1€ Filter", CHI 2012.
 */
import { CONFIG } from '../core/config.js';

/** How much of the new value to take, for a given cutoff frequency. */
function alpha(dtSeconds, cutoffHz) {
  const r = 2 * Math.PI * cutoffHz * dtSeconds;
  return r / (r + 1);
}

/** A One-Euro filter for a single number. */
export class OneEuroFilter {
  constructor({ minCutoff, beta, dCutoff }) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  /** Forget history (use when a new gesture starts). */
  reset() {
    this.lastValue = null;
    this.lastDerivative = 0;
    this.lastTime = null;
  }

  /** Feed a new raw value at time `tMs`; returns the smoothed value. */
  filter(value, tMs) {
    if (this.lastValue === null) {
      this.lastValue = value;
      this.lastTime = tMs;
      return value;
    }
    const dt = Math.max((tMs - this.lastTime) / 1000, 1e-3);
    this.lastTime = tMs;

    // 1. Smooth the speed.
    const derivative = (value - this.lastValue) / dt;
    const aD = alpha(dt, this.dCutoff);
    this.lastDerivative = aD * derivative + (1 - aD) * this.lastDerivative;

    // 2. Faster movement → higher cutoff → less smoothing.
    const cutoff = this.minCutoff + this.beta * Math.abs(this.lastDerivative);
    const a = alpha(dt, cutoff);
    this.lastValue = a * value + (1 - a) * this.lastValue;
    return this.lastValue;
  }
}

/** Two One-Euro filters (x and y) for smoothing a 2D point. */
export function createPointFilter(options = CONFIG.gestures.smoothing) {
  const fx = new OneEuroFilter(options);
  const fy = new OneEuroFilter(options);
  return {
    /** Smooth `point` ({x, y}) observed at time `tMs`. */
    filter(point, tMs) {
      return { x: fx.filter(point.x, tMs), y: fy.filter(point.y, tMs) };
    },
    reset() {
      fx.reset();
      fy.reset();
    },
  };
}
