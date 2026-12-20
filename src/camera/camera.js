/**
 * camera.js
 * Starts and stops the front webcam, picks a real webcam over virtual
 * cameras, and turns the browser's cryptic camera errors into friendly
 * messages the presenter can act on.
 */
import { CONFIG } from '../core/config.js';

/** An error with a short `code` the UI can use and a friendly `message`. */
export class CameraError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'CameraError';
    this.code = code; // 'unsupported' | 'insecure' | 'denied' | 'not-found' | 'in-use' | 'unknown'
  }
}

/** Translate a getUserMedia() error into a CameraError with plain English. */
function toCameraError(err) {
  switch (err?.name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return new CameraError(
        'denied',
        'Camera access was blocked. Click the camera icon in the address bar, choose “Allow”, then press Retry.',
      );
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return new CameraError('not-found', 'No camera was found. Connect a webcam, then press Retry.');
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return new CameraError(
        'in-use',
        'Your camera is busy in another app (Zoom, Teams, Meet…). Close that app, then press Retry.',
      );
    default:
      return new CameraError('unknown', `The camera could not start (${err?.message || 'unknown error'}). Press Retry.`);
  }
}

/** Wait until the video has real frames (with a safety timeout). */
function waitForFrames(video, timeoutMs = 8000) {
  if (video.readyState >= 2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new CameraError('in-use', 'The camera did not send any picture. Close other apps using it, then press Retry.')), timeoutMs);
    video.addEventListener(
      'loadeddata',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

// ---- Choosing which camera ------------------------------------------------
// Laptops often list a "virtual camera" first (Windows Phone Link, OBS…).
// Chrome opens the first one by default, which can show a black picture, so
// we prefer a real webcam unless the presenter picked a camera themselves.

const VIRTUAL_CAMERA = /virtual|obs|snap camera|droidcam|camo|manycam|xsplit|broadcast|iriun|epoccam|ndi/i;
const STORAGE_KEY = 'airslide.cameraId';

/** True if a camera's name looks like a software (virtual) camera. */
export function isVirtualCamera(label) {
  return VIRTUAL_CAMERA.test(label || '');
}

/** The camera the presenter chose last time (or null). */
function savedCameraId() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode etc.)
  }
}

/** Remember the presenter's camera choice for next time. */
export function saveCameraId(deviceId) {
  try {
    localStorage.setItem(STORAGE_KEY, deviceId);
  } catch {
    // ignore: the choice just won't be remembered
  }
}

/**
 * All video cameras: [{ deviceId, label }]. Labels are empty until the user
 * has allowed camera access once.
 */
export async function listCameras() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d) => ({ deviceId: d.deviceId, label: d.label }));
  } catch {
    return [];
  }
}

/** Pick a camera: the saved choice if it still exists, else the first real webcam. */
function preferredCamera(cameras) {
  const saved = savedCameraId();
  if (saved && cameras.some((c) => c.deviceId === saved)) return saved;
  const real = cameras.find((c) => c.label && !isVirtualCamera(c.label));
  return real?.deviceId ?? null;
}

/** Ask the browser for a camera stream (a specific device, or the default). */
function openStream(deviceId) {
  const { width, height, frameRate, facingMode } = CONFIG.camera;
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode }),
      width: { ideal: width },
      height: { ideal: height },
      frameRate: { ideal: frameRate },
    },
  });
}

/**
 * Get a stream from the best camera. If the browser handed us a virtual
 * camera although a real webcam exists (first visit: names were hidden until
 * permission was granted), switch to the real one.
 */
async function openBestStream(requestedId) {
  let deviceId = requestedId ?? preferredCamera(await listCameras());
  let stream;
  try {
    stream = await openStream(deviceId);
  } catch (err) {
    // The remembered camera vanished or is busy: fall back to the default.
    if (!deviceId || err?.name === 'NotAllowedError') throw err;
    deviceId = null;
    stream = await openStream(null);
  }

  const label = stream.getVideoTracks()[0]?.label ?? '';
  if (!requestedId && isVirtualCamera(label)) {
    const real = (await listCameras()).find((c) => c.label && !isVirtualCamera(c.label));
    if (real) {
      try {
        const better = await openStream(real.deviceId);
        stream.getTracks().forEach((t) => t.stop());
        stream = better;
      } catch {
        // real webcam busy: keep the virtual one rather than nothing
      }
    }
  }
  return stream;
}

/**
 * Start the webcam and play it in `video`.
 * @param {HTMLVideoElement} video
 * @param {object} [options]
 * @param {string} [options.deviceId]  a specific camera (from the switch button)
 * @param {() => void} [options.onEnded] called if the camera stops by itself (unplugged)
 * @returns {Promise<{ width, height, deviceId, label }>} the camera actually used
 * @throws {CameraError}
 */
export async function startCamera(video, { deviceId, onEnded } = {}) {
  if (!window.isSecureContext) {
    throw new CameraError('insecure', 'The camera only works on https:// or localhost. Open AirSlide from a secure address.');
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('unsupported', 'This browser cannot use the camera. Please use Chrome, Edge or Firefox.');
  }

  let stream;
  try {
    stream = await openBestStream(deviceId);
  } catch (err) {
    throw toCameraError(err);
  }

  const [track] = stream.getVideoTracks();
  track?.addEventListener('ended', () => onEnded?.());

  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  try {
    await video.play();
    await waitForFrames(video);
  } catch (err) {
    stopCamera(video);
    throw err instanceof CameraError ? err : toCameraError(err);
  }

  return {
    width: video.videoWidth,
    height: video.videoHeight,
    deviceId: track?.getSettings().deviceId ?? null,
    label: track?.label ?? 'Camera',
  };
}

/**
 * Change the resolution of the running camera without restarting it (used to
 * speed up slow laptops). Resolves with the size the camera actually gives;
 * rejects if the camera can't change (the caller then simply keeps going).
 * @param {HTMLVideoElement} video
 * @param {number} width
 * @param {number} height
 * @returns {Promise<{ width: number, height: number }>}
 */
export async function setCameraResolution(video, width, height) {
  const track = video.srcObject?.getVideoTracks()[0];
  if (!track?.applyConstraints) throw new Error('camera cannot change resolution');
  await track.applyConstraints({ width: { ideal: width }, height: { ideal: height } });

  // The <video> element updates its size a moment later: wait for that.
  const deadline = performance.now() + 1500;
  while (performance.now() < deadline && video.videoWidth > width + 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return { width: video.videoWidth, height: video.videoHeight };
}

/** Stop the webcam completely (the camera light turns off). */
export function stopCamera(video) {
  const stream = video.srcObject;
  if (stream) {
    for (const track of stream.getTracks()) track.stop();
  }
  video.pause();
  video.srcObject = null;
}
