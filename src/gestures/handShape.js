/**
 * handShape.js
 * Turns MediaPipe's 21 raw landmarks into simple, scale-free numbers:
 * "how straight is each finger?", "how far apart are thumb and index?".
 *
 * Everything uses DISTANCES (not angles), divided by the hand's size, so a
 * hand close to the camera and a hand far away give the same values.
 *
 * Landmark map:  0 wrist | thumb 1-4 | index 5-8 | middle 9-12 | ring 13-16 | pinky 17-20
 *                (in each finger: knuckle, middle joint, top joint, tip)
 */
import { CONFIG } from '../core/config.js';

export const LM = Object.freeze({
  WRIST: 0,
  THUMB_IP: 3,
  THUMB_TIP: 4,
  INDEX_MCP: 5,
  INDEX_PIP: 6,
  INDEX_TIP: 8,
  MIDDLE_MCP: 9,
  MIDDLE_PIP: 10,
  MIDDLE_TIP: 12,
  RING_PIP: 14,
  RING_TIP: 16,
  PINKY_MCP: 17,
  PINKY_PIP: 18,
  PINKY_TIP: 20,
});

/** For each long finger: [middle joint (PIP), fingertip]. */
const FINGER_JOINTS = {
  index: [LM.INDEX_PIP, LM.INDEX_TIP],
  middle: [LM.MIDDLE_PIP, LM.MIDDLE_TIP],
  ring: [LM.RING_PIP, LM.RING_TIP],
  pinky: [LM.PINKY_PIP, LM.PINKY_TIP],
};

export const LONG_FINGERS = Object.freeze(['index', 'middle', 'ring', 'pinky']);

/**
 * 3D distance between two landmarks.
 * MediaPipe gives x as a fraction of the frame WIDTH and y of the HEIGHT,
 * so x (and z, which uses x's scale) are multiplied by the aspect ratio to
 * make one unit mean the same length in every direction.
 */
export function landmarkDistance(a, b, aspect) {
  const dx = (a.x - b.x) * aspect;
  const dy = a.y - b.y;
  const dz = (a.z - b.z) * aspect * CONFIG.gestures.depthWeight;
  return Math.hypot(dx, dy, dz);
}

/**
 * Analyse one hand. Returns everything the detectors need:
 * {
 *   size,            palm length (wrist → middle knuckle)
 *   extension,       { thumb, index, middle, ring, pinky } — see below
 *   pinchDistance,   thumb tip ↔ index tip, × hand size
 *   wrist, indexTip, pinchPoint   positions in camera space (0–1)
 *   wristScaled      wrist in aspect-corrected units (for movement checks)
 * }
 *
 * Long-finger extension = (wrist→tip − wrist→PIP) / size:
 *   straight finger ≈ +0.45, relaxed ≈ 0.1, curled into a fist ≈ −0.3.
 * Thumb extension = thumb tip ↔ index knuckle / size:
 *   spread out ≈ 0.8, tucked in ≈ 0.35.
 */
export function analyzeHand(landmarks, aspect) {
  const dist = (i, j) => landmarkDistance(landmarks[i], landmarks[j], aspect);
  const size = Math.max(dist(LM.WRIST, LM.MIDDLE_MCP), 1e-4);

  const extension = { thumb: dist(LM.THUMB_TIP, LM.INDEX_MCP) / size };
  for (const finger of LONG_FINGERS) {
    const [pip, tip] = FINGER_JOINTS[finger];
    extension[finger] = (dist(LM.WRIST, tip) - dist(LM.WRIST, pip)) / size;
  }

  const thumbTip = landmarks[LM.THUMB_TIP];
  const indexTip = landmarks[LM.INDEX_TIP];
  const wrist = landmarks[LM.WRIST];

  return {
    landmarks,
    size,
    extension,
    pinchDistance: dist(LM.THUMB_TIP, LM.INDEX_TIP) / size,
    wrist: { x: wrist.x, y: wrist.y },
    wristScaled: { x: wrist.x * aspect, y: wrist.y },
    indexTip: { x: indexTip.x, y: indexTip.y },
    pinchPoint: { x: (thumbTip.x + indexTip.x) / 2, y: (thumbTip.y + indexTip.y) / 2 },
  };
}

/** True if `finger` ('index' | 'middle' | 'ring' | 'pinky') is straight. */
export function isExtended(shape, finger) {
  return shape.extension[finger] > CONFIG.gestures.finger.extendedMin;
}

/** True if `finger` is clearly curled into the palm. */
export function isCurled(shape, finger) {
  return shape.extension[finger] < CONFIG.gestures.finger.curledMax;
}

/** True if the thumb is spread away from the hand. */
export function isThumbOpen(shape) {
  return shape.extension.thumb > CONFIG.gestures.thumb.openMin;
}
