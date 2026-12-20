/**
 * config.js
 * Every tunable number and path lives here, so tuning AirSlide for a
 * different laptop, camera or room means editing only this file.
 */

// Respects Vite's `base` option so the app also works from a sub-folder.
const BASE = import.meta.env.BASE_URL;

export const CONFIG = {
  /** Local file locations — nothing is ever loaded from a CDN. */
  assets: {
    handModel: `${BASE}models/hand_landmarker.task`,
    mediapipeWasmDir: `${BASE}mediapipe/wasm/`,
    pdfjsDir: `${BASE}pdfjs/`,
  },

  /** Slide rendering and transitions. */
  slides: {
    transitionMs: 300, // slide + fade animation length
    transitionOffsetPercent: 6, // how far slides slide during the transition
    stagePaddingPx: 24, // empty space around the slide
    maxPixelRatio: 2, // cap for very high-DPI screens (keeps renders fast)
    maxCanvasPixels: 12_000_000, // hard cap per pre-rendered slide (~4K)
    resizeDebounceMs: 150, // wait for resizing to settle before re-rendering
  },

  /** Webcam request. Low resolution = fast tracking; 640×480 is plenty. */
  camera: {
    width: 640,
    height: 480,
    frameRate: 30,
    facingMode: 'user', // front camera
  },

  /** MediaPipe HandLandmarker settings. */
  tracking: {
    numHands: 2,
    delegate: 'GPU', // falls back to 'CPU' automatically if GPU fails
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  },

  /** Small mirrored webcam box in the bottom-right corner. */
  preview: {
    widthPx: 240, // on-screen width; height follows the camera aspect ratio
    marginPx: 16, // distance from the window edges
  },

  /** How often the HUD refreshes numbers like FPS (ms). */
  hud: {
    fpsRefreshMs: 500,
  },

  /** Built-in demo slides are drawn at this logical size (16:9). */
  demo: {
    width: 1920,
    height: 1080,
  },

  /** Colours shared between CSS and canvas drawing. */
  colors: {
    accent: '#6C5CE7',
    accentLight: '#A29BFE',
    background: '#07070D',
    text: '#ECEBFF',
    textDim: '#9A98B8',
  },
};
