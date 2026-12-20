/**
 * camera.js
 * Starts and stops the front webcam, and turns the browser's cryptic camera
 * errors into friendly messages the presenter can act on.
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

/**
 * Start the webcam and play it in `video`.
 * @param {HTMLVideoElement} video
 * @param {() => void} [onEnded] called if the camera stops by itself (unplugged)
 * @returns {Promise<{ width: number, height: number }>} real camera size
 * @throws {CameraError}
 */
export async function startCamera(video, onEnded) {
  if (!window.isSecureContext) {
    throw new CameraError('insecure', 'The camera only works on https:// or localhost. Open AirSlide from a secure address.');
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('unsupported', 'This browser cannot use the camera. Please use Chrome, Edge or Firefox.');
  }

  const { width, height, frameRate, facingMode } = CONFIG.camera;
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode,
        width: { ideal: width },
        height: { ideal: height },
        frameRate: { ideal: frameRate },
      },
    });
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
