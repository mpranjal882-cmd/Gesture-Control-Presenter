/**
 * zoomDetector.js
 * Two-hand pinch zoom — implemented in Stage 6.
 * The stub already has the same interface the engine calls every frame, so
 * adding the real logic later needs no change to gestureEngine.js.
 */

export function createZoomDetector() {
  return {
    /** Called every frame with all detected hands. Returns true while zooming. */
    update() {
      return false;
    },
    reset() {},
    debug: () => ({ active: false }),
  };
}
