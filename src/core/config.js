/**
 * config.js
 * Every tunable number and path lives here, so tuning AirSlide for a
 * different laptop, camera or room means editing only this file.
 */

// Respects Vite's `base` option so the app also works from a sub-folder.
// (Falls back to "/" when the file is loaded outside Vite, e.g. in tests.)
const BASE = import.meta.env?.BASE_URL ?? '/';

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

  /**
   * Gesture recognition. Distances marked "× hand size" are divided by the
   * palm length (wrist → middle-finger knuckle), so they work the same
   * whether the hand is near or far from the camera.
   */
  gestures: {
    stableFrames: 3, // a pose must be seen this many frames in a row
    depthWeight: 1, // how much MediaPipe's z (depth) counts in distances (0 = 2D only)
    maxHandJumpPerFrame: 0.2, // wrist jump (× frame) that means "a different hand"
    primaryHandKeepRatio: 0.85, // keep following the same hand unless another is clearly bigger

    // Finger extension = (wrist→tip − wrist→middle knuckle) × hand size.
    // ≈ +0.45 when straight, ≈ −0.3 when fully curled.
    finger: {
      extendedMin: 0.2, // above this = extended
      curledMax: 0.0, // below this = curled
    },
    thumb: {
      openMin: 0.5, // thumb tip ↔ index knuckle distance × hand size
    },
    point: {
      othersMax: 0.12, // middle/ring/pinky must stay below this extension
    },
    pinch: {
      onDistance: 0.25, // thumb tip ↔ index tip × hand size: pinch starts below this
      offDistance: 0.38, // …and ends above this (gap = hysteresis, no flicker)
      minIndexExtension: -0.25, // stops a closed fist from counting as a pinch
    },
    swipe: {
      windowMs: 300, // look at wrist movement over this time
      minDistance: 0.25, // horizontal move needed (× frame width)
      maxVertical: 0.15, // allowed vertical drift (× frame height)
      maxVerticalRatio: 0.6, // …and vertical must be smaller than 0.6 × horizontal
      cooldownMs: 800, // one swipe = one slide
      oppositeCooldownMs: 1200, // longer pause before the reverse direction (the hand's return move)
      ignoreWhile: ['PINCH', 'POINT', 'ZOOM'], // no swipes while drawing, pointing or zooming
    },
    zoom: {
      min: 1,
      max: 3,
      resetAnimationMs: 250,
    },
    hold: {
      durationMs: 1000, // open palm / fist must be held this long
      maxMovement: 0.4, // wrist may drift this much (× hand size) before the timer restarts
    },
    // One-Euro filter for fingertip positions (coordinates are 0–1).
    // Lower minCutoff = steadier when still; higher beta = less lag when moving fast.
    smoothing: {
      minCutoff: 1.2,
      beta: 8,
      dCutoff: 1.0,
    },
  },

  /** How often the HUD refreshes numbers like FPS (ms). */
  hud: {
    fpsRefreshMs: 500,
  },

  /** Automatic quality drop when tracking is too slow. */
  performance: {
    lowFps: 20, // below this the tracking feels laggy…
    lowForMs: 3000, // …and if it stays this long, lower the camera resolution
    warmupMs: 3000, // ignore the first seconds after starting / changing (model warm-up)
    // Each step is tried in order; the first one is CONFIG.camera's size.
    resolutions: [
      { width: 640, height: 480 },
      { width: 480, height: 360 },
      { width: 320, height: 240 },
    ],
  },

  /** Lighting / position tips when no hand is seen while presenting. */
  handTips: {
    afterMs: 10000, // no hand for this long → show the tips
    repeatAfterMs: 120000, // don't nag: at most once every 2 minutes
  },

  /** Small banner at the top for notices and tips. */
  notice: {
    visibleMs: 6000,
  },

  /** Camera → slide mapping. */
  overlay: {
    // Only the central 80% of the camera picture maps onto the slide, so the
    // slide's edges are reachable without moving the hand out of view.
    activeZone: 0.8,
  },

  /** Red laser dot (POINT gesture). */
  laser: {
    color: '#FF3030',
    radiusPx: 7, // bright core
    glowPx: 26, // soft halo around it
    trailMs: 140, // how long the fading tail is
    followMs: 30, // extra display smoothing between camera frames (60 Hz screens)
    fadeOutMs: 220, // fade when you stop pointing
  },

  /** Air drawing (PINCH gesture). */
  pen: {
    widthRatio: 0.0045, // line width as a fraction of the slide width
    minPointDistance: 0.002, // ignore smaller moves (fraction of slide) → no jitter blobs
    clearFadeMs: 300,
    // Keys 1–4. Chosen to stay visible on both dark and white slides.
    colors: [
      { name: 'Purple', value: '#7C6CFF' },
      { name: 'Red', value: '#FF4757' },
      { name: 'Green', value: '#2ED573' },
      { name: 'Yellow', value: '#FFC312' },
    ],
  },

  /** Centre toast shown after every action. */
  toast: {
    visibleMs: 650, // fully visible time
    fadeMs: 600, // fade-out time
  },

  /** Ring that fills while holding an open palm / fist. */
  holdRing: {
    showAfter: 0.15, // don't flash the ring for very short holds (0–1)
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
