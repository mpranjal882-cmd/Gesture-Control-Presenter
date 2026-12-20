/**
 * handTracker.js
 * Loads MediaPipe's HandLandmarker from our own /public files (works offline)
 * and finds up to two hands in a video frame.
 *
 * It tries the GPU first (fast) and quietly falls back to the CPU if the
 * GPU is not available or fails.
 */
import { HandLandmarker } from '@mediapipe/tasks-vision';
import { CONFIG } from '../core/config.js';

/** Where the WASM runtime lives — copied there by scripts/copy-mediapipe-wasm.js. */
function wasmFileset() {
  const dir = CONFIG.assets.mediapipeWasmDir;
  return {
    wasmLoaderPath: `${dir}vision_wasm_internal.js`,
    wasmBinaryPath: `${dir}vision_wasm_internal.wasm`,
  };
}

/** Create a HandLandmarker using the given delegate ('GPU' or 'CPU'). */
function createLandmarker(delegate) {
  const t = CONFIG.tracking;
  return HandLandmarker.createFromOptions(wasmFileset(), {
    baseOptions: { modelAssetPath: CONFIG.assets.handModel, delegate },
    runningMode: 'VIDEO',
    numHands: t.numHands,
    minHandDetectionConfidence: t.minHandDetectionConfidence,
    minHandPresenceConfidence: t.minHandPresenceConfidence,
    minTrackingConfidence: t.minTrackingConfidence,
  });
}

let trackerPromise = null;

/**
 * Load the hand tracker once and reuse it (loading takes ~1–2 s).
 * Resolves to { detect(video, timestampMs), delegate }.
 */
export function loadHandTracker() {
  if (!trackerPromise) {
    trackerPromise = buildTracker().catch((err) => {
      trackerPromise = null; // allow a retry later
      throw err;
    });
  }
  return trackerPromise;
}

async function buildTracker() {
  let delegate = CONFIG.tracking.delegate;
  let landmarker;
  try {
    landmarker = await createLandmarker(delegate);
  } catch (err) {
    if (delegate !== 'GPU') throw err;
    console.warn('[handTracker] GPU delegate failed, using CPU instead:', err);
    delegate = 'CPU';
    landmarker = await createLandmarker(delegate);
  }

  let lastTimestamp = 0;
  let switchingToCpu = false;

  /**
   * Find hands in the current video frame.
   * Returns an array of { landmarks: [{x,y,z}×21], handedness, score }.
   * x and y are 0–1 in the (un-mirrored) camera image.
   */
  function detect(video, timestampMs) {
    // MediaPipe requires strictly increasing timestamps.
    const timestamp = Math.max(timestampMs, lastTimestamp + 1);
    lastTimestamp = timestamp;

    let result;
    try {
      result = landmarker.detectForVideo(video, timestamp);
    } catch (err) {
      // Some GPUs fail only at run time — rebuild once on the CPU.
      if (delegate === 'GPU' && !switchingToCpu) {
        switchingToCpu = true;
        console.warn('[handTracker] GPU detection failed, switching to CPU:', err);
        createLandmarker('CPU')
          .then((cpu) => {
            landmarker.close();
            landmarker = cpu;
            delegate = 'CPU';
            tracker.delegate = 'CPU';
          })
          .catch((cpuErr) => console.error('[handTracker] CPU fallback failed:', cpuErr));
      }
      return [];
    }

    return result.landmarks.map((landmarks, i) => {
      const category = result.handedness?.[i]?.[0];
      return { landmarks, handedness: category?.categoryName ?? 'Unknown', score: category?.score ?? 0 };
    });
  }

  const tracker = { detect, delegate };
  return tracker;
}
