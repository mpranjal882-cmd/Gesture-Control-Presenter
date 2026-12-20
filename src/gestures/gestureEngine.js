/**
 * gestureEngine.js
 * Turns hands into gestures. Every camera frame it:
 *  1. analyses each hand (handShape.js) and picks the main hand
 *     (the biggest = closest to the camera; it keeps following that hand)
 *  2. finds the "raw pose" by priority: ZOOM (two hands pinching) > PINCH >
 *     FIST > PALM > POINT
 *  3. only accepts a pose once it was seen 3 frames in a row ("stable pose")
 *     — a single noisy frame can never fire a gesture
 *  4. lets the active pose's detector emit its events (laser, drawing, holds, zoom)
 *  5. checks for swipes (not while pinching / pointing / zooming)
 * While paused, ONLY the fist is checked, so you can always resume.
 *
 * Usage:  engine.on('SWIPE_RIGHT', fn) … engine.update(hands, timeMs)
 *
 * Events: SWIPE_LEFT, SWIPE_RIGHT,
 *         POINT_START, POINT_MOVE {x,y}, POINT_END,
 *         PINCH_START, PINCH_MOVE {x,y}, PINCH_END,
 *         ZOOM_START {center, distance}, ZOOM_MOVE {center, distance}, ZOOM_END,
 *         HOLD_PROGRESS {gesture, progress}, HOLD_END {gesture, completed},
 *         PALM_HOLD, FIST_HOLD, POSE {pose}
 * Positions are in camera space (0–1, NOT mirrored).
 */
import { CONFIG } from '../core/config.js';
import { createEventBus } from '../core/eventBus.js';
import { analyzeHand } from './handShape.js';
import { createFistDetector } from './detectors/fistDetector.js';
import { createPalmDetector } from './detectors/palmDetector.js';
import { createPinchDetector } from './detectors/pinchDetector.js';
import { createPointDetector } from './detectors/pointDetector.js';
import { createSwipeDetector } from './detectors/swipeDetector.js';
import { createZoomDetector } from './detectors/zoomDetector.js';

/**
 * One-hand poses checked after ZOOM and PINCH, highest priority first.
 * Full order: ZOOM > PINCH > FIST > PALM > POINT (pinch beats point, as specified).
 */
const PRIORITY = ['FIST', 'PALM', 'POINT'];

/**
 * @param {object} options
 * @param {() => boolean} options.isPaused  true while gesture control is OFF
 */
export function createGestureEngine({ isPaused }) {
  const cfg = CONFIG.gestures;
  const events = createEventBus();
  const emit = events.emit;

  const poses = {
    ZOOM: createZoomDetector(emit),
    PINCH: createPinchDetector(emit),
    FIST: createFistDetector(emit),
    PALM: createPalmDetector(emit),
    POINT: createPointDetector(emit),
  };
  const swipe = createSwipeDetector(emit);
  // After a two-hand zoom, the hand that lets go last is still pinching —
  // it must open once before it can draw, or it would leave a stray line.
  let blockPinchUntilRelease = false;

  let aspect = 4 / 3;
  let candidate = 'NONE'; // pose seen in the latest frames
  let candidateFrames = 0; // how many frames in a row
  let stablePose = 'NONE'; // the pose we act on
  let primaryWrist = null; // last position of the main hand
  let framesWithHand = 0;
  let lastFrame = null; // kept for the debug panel

  /**
   * Choose which hand drives single-hand gestures: keep the hand we were
   * already following unless another one is clearly bigger (closer).
   */
  function choosePrimary(shapes) {
    if (shapes.length === 0) return -1;
    let largest = 0;
    shapes.forEach((s, i) => {
      if (s.size > shapes[largest].size) largest = i;
    });
    if (primaryWrist) {
      let nearest = -1;
      let nearestDist = Infinity;
      shapes.forEach((s, i) => {
        const d = Math.hypot(s.wrist.x - primaryWrist.x, s.wrist.y - primaryWrist.y);
        if (d < nearestDist) {
          nearest = i;
          nearestDist = d;
        }
      });
      const isSameHand = nearestDist < cfg.maxHandJumpPerFrame;
      const stillBigEnough = shapes[nearest].size >= shapes[largest].size * cfg.primaryHandKeepRatio;
      if (isSameHand && stillBigEnough) return nearest;
    }
    return largest;
  }

  /** Switch the acted-on pose: end the old one, start the new one. */
  function setStablePose(next, frame) {
    if (next === stablePose) return;
    if (stablePose === 'ZOOM') blockPinchUntilRelease = true;
    poses[stablePose]?.exit(frame);
    stablePose = next;
    poses[next]?.enter(frame);
    emit('POSE', { pose: next });
  }

  /** The highest-priority pose being made right now. */
  function detectRawPose(shape, shapes, paused) {
    if (!shape || paused) {
      poses.PINCH.resetHysteresis();
      poses.ZOOM.resetHysteresis();
      if (!shape) blockPinchUntilRelease = false;
      return shape && poses.FIST.matches(shape) ? 'FIST' : 'NONE';
    }
    // Two-hand zoom looks at all hands and beats every one-hand pose.
    if (poses.ZOOM.matches(shapes)) return 'ZOOM';

    // Pinch beats the other one-hand poses (checked every frame so its
    // hysteresis memory stays correct).
    const pinching = poses.PINCH.matches(shape);
    if (blockPinchUntilRelease) {
      // Unblock only once NO hand is pinching any more (the main hand may
      // switch to the hand that let go first).
      const anyPinching = shapes.some((s) => s.pinchDistance < cfg.pinch.offDistance);
      if (!anyPinching) blockPinchUntilRelease = false;
    }
    if (pinching) return blockPinchUntilRelease ? 'NONE' : 'PINCH';

    for (const name of PRIORITY) {
      if (poses[name].matches(shape)) return name;
    }
    return 'NONE';
  }

  /**
   * Process one camera frame.
   * @param {Array} hands  from handTracker.detect()
   * @param {number} t     timestamp in ms
   */
  function update(hands, t) {
    const paused = isPaused();
    const shapes = hands.map((hand) => analyzeHand(hand.landmarks, aspect));
    const primary = choosePrimary(shapes);
    const shape = primary >= 0 ? shapes[primary] : null;

    // Did the main hand "teleport"? (another person's hand, or tracking glitch)
    const jumped =
      shape !== null &&
      primaryWrist !== null &&
      Math.hypot(shape.wrist.x - primaryWrist.x, shape.wrist.y - primaryWrist.y) > cfg.maxHandJumpPerFrame;
    primaryWrist = shape ? shape.wrist : null;
    framesWithHand = shape ? framesWithHand + 1 : 0;

    const frame = { t, shape, shapes, jumped, paused, aspect };

    // 1. Raw pose → stable pose (must repeat for N frames).
    const raw = detectRawPose(shape, shapes, paused);
    if (raw === candidate) candidateFrames += 1;
    else {
      candidate = raw;
      candidateFrames = 1;
    }
    // Pausing stops the laser / pen immediately (no 3-frame wait).
    if (paused && stablePose !== 'NONE' && stablePose !== 'FIST') setStablePose('NONE', frame);
    if (candidateFrames >= cfg.stableFrames) setStablePose(candidate, frame);

    // 2. Let the active pose emit its events.
    if (shape && stablePose !== 'NONE') poses[stablePose].update(frame);

    // 3. Swipes: not while paused, drawing or pointing, and only for a hand
    //    that has been visible for a few frames (not one entering the frame).
    const busy = cfg.swipe.ignoreWhile.includes(stablePose) || cfg.swipe.ignoreWhile.includes(candidate);
    const swipeAllowed = !paused && !busy && framesWithHand >= cfg.stableFrames;
    if (swipe.update(frame, swipeAllowed)) {
      poses.PALM.interrupt(t, shape);
      poses.FIST.interrupt(t, shape);
    }

    lastFrame = { frame, raw };
  }

  /** End every active gesture (camera stopped, presentation closed…). */
  function reset() {
    setStablePose('NONE', { t: performance.now(), shape: null });
    candidate = 'NONE';
    candidateFrames = 0;
    primaryWrist = null;
    framesWithHand = 0;
    blockPinchUntilRelease = false;
    poses.PINCH.resetHysteresis();
    poses.ZOOM.resetHysteresis();
    swipe.reset();
    lastFrame = null;
  }

  /** Raw numbers for the debug panel (D key). */
  function getDebugInfo() {
    const shape = lastFrame?.frame.shape ?? null;
    return {
      hands: lastFrame?.frame.shapes.length ?? 0,
      raw: lastFrame?.raw ?? 'NONE',
      stable: stablePose,
      paused: isPaused(),
      size: shape?.size ?? 0,
      extension: shape?.extension ?? null,
      pinchDistance: shape?.pinchDistance ?? null,
      swipe: swipe.debug(),
      hold: { PALM: poses.PALM.getProgress(), FIST: poses.FIST.getProgress() },
    };
  }

  return {
    on: events.on,
    off: events.off,
    update,
    reset,
    getDebugInfo,
    getPose: () => stablePose,
    /** Tell the engine the camera's width / height (for correct distances). */
    setAspect(value) {
      if (value > 0) aspect = value;
    },
  };
}
