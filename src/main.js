/**
 * main.js
 * Entry point. Creates every module and connects them. It holds no logic
 * of its own beyond "when X happens, tell Y".
 */
import '@fontsource-variable/inter';
import './styles/variables.css';
import './styles/base.css';
import './styles/start-screen.css';
import './styles/presenter.css';
import './styles/hud.css';

import { listCameras, saveCameraId, setCameraResolution, startCamera, stopCamera } from './camera/camera.js';
import { ACTIONS, registerAction, runAction } from './core/actions.js';
import { CONFIG } from './core/config.js';
import { bus } from './core/eventBus.js';
import { getState, setState } from './core/state.js';
import { initKeyboard } from './input/keyboard.js';
import { loadHandTracker } from './tracking/handTracker.js';
import { createTrackingLoop } from './tracking/trackingLoop.js';
import { createPerformanceGuard } from './tracking/performanceGuard.js';
import { createGestureEngine } from './gestures/gestureEngine.js';
import { createCameraPreview } from './ui/cameraPreview.js';
import { createDebugPanel } from './ui/debugPanel.js';
import { createDemoSource } from './slides/demoSlides.js';
import { loadPdf } from './slides/pdfLoader.js';
import { createSlideNavigator } from './slides/slideNavigator.js';
import { createSlideRenderer } from './slides/slideRenderer.js';
import { createSlideZoom } from './slides/slideZoom.js';
import { exitFullscreen, isFullscreen, msSinceFullscreenExit, toggleFullscreen } from './ui/fullscreen.js';
import { createPresenterView } from './ui/presenterView.js';
import { initStartScreen } from './ui/startScreen.js';
import { createStatusHud } from './ui/statusHud.js';
import { createDrawingLayer } from './overlay/drawingLayer.js';
import { createLaserPointer } from './overlay/laserPointer.js';
import { createHoldRing } from './ui/holdRing.js';
import { createToast } from './ui/toast.js';
import { initSettings } from './core/settings.js';
import { createSettingsPanel } from './ui/settingsPanel.js';
import { createTutorial } from './ui/tutorial.js';
import { createNotice } from './ui/notice.js';
import { createHandTips } from './ui/handTips.js';
import { registerOffline } from './offline/registerOffline.js';

// ---- Create modules ------------------------------------------------------
const settings = initSettings(); // first: applies saved preferences to CONFIG
const presenter = createPresenterView();
const renderer = createSlideRenderer({
  stage: presenter.elements.stage,
  viewport: presenter.elements.viewport,
  canvases: presenter.elements.slideCanvases,
});
const slideNav = createSlideNavigator();
const startScreen = initStartScreen({ onPdf: openPdf, onDemo: openDemo });
const preview = createCameraPreview({
  onRetry: () => startTracking(),
  onSwitch: () => runAction(ACTIONS.SWITCH_CAMERA, { source: 'ui' }),
});
const gestures = createGestureEngine({ isPaused: () => getState().paused });
const laser = createLaserPointer({ canvas: presenter.elements.laserCanvas, engine: gestures });
const zoom = createSlideZoom({ content: presenter.elements.content, engine: gestures });
const drawing = createDrawingLayer({
  canvas: presenter.elements.drawCanvas,
  engine: gestures,
  toContent: zoom.toContent,
  getScale: zoom.getScale,
});
createStatusHud();
createDebugPanel(gestures);
const toast = createToast();
createHoldRing(gestures, zoom.isZoomed);
const tutorial = createTutorial({ engine: gestures, showToast: toast.show });
const settingsPanel = createSettingsPanel({ onReplayTutorial: () => tutorial.start() });
const notice = createNotice();
createHandTips({ notice });
const perfGuard = createPerformanceGuard({ onLowFps: lowerCameraResolution, onStillSlow: warnStillSlow });

// Apply settings that live outside CONFIG (now, and whenever they change).
function applySettings(s) {
  laser.setColor(s.laserColor);
  preview.setSkeletonVisible(s.showSkeleton);
}
applySettings(settings);
bus.on('settings:change', applySettings);

registerOffline(); // production only: keeps a copy of the app for offline use

// Development only: lets you poke the engine from the browser console.
if (import.meta.env.DEV) window.__airslide = { gestures, getState, setState, perfGuard, notice };

let currentSource = null;

// ---- Camera + hand tracking ---------------------------------------------
let trackingLoop = null;
let trackingSession = 0; // increases on every start/stop, cancels stale starts
let lastFpsUpdate = 0;
let cameras = []; // available cameras (for the switch button)
let currentCameraId = null;

/** Called for every new camera frame with the hands that were found. */
function handleFrame({ hands, timestamp, fps }) {
  setState({ handDetected: hands.length > 0 });
  if (timestamp - lastFpsUpdate > CONFIG.hud.fpsRefreshMs) {
    lastFpsUpdate = timestamp;
    setState({ fps: Math.round(fps) });
  }
  preview.drawHands(hands);
  gestures.update(hands, timestamp);
  perfGuard.update(fps, timestamp);
}

/**
 * Tracking is too slow: run the camera at a smaller size (called by the
 * performance guard). Landmarks are 0–1 values, so nothing else changes.
 */
async function lowerCameraResolution({ width, height }) {
  const session = trackingSession;
  const size = await setCameraResolution(preview.video, width, height);
  if (session !== trackingSession) return;
  preview.setVideoSize(size.width, size.height);
  gestures.setAspect(size.width / size.height);
  console.info(`[main] low FPS: camera lowered to ${size.width}×${size.height}`);
  notice.show({
    id: 'performance',
    icon: '⚡',
    title: 'Camera quality lowered',
    text: `Tracking was running slowly, so the camera now uses ${size.width}×${size.height} to keep gestures smooth.`,
  });
}

/** Even the smallest camera size is too slow: tell the presenter what helps. */
function warnStillSlow() {
  notice.show({
    id: 'performance',
    icon: '🐢',
    title: 'Tracking is still slow',
    text: 'Close other heavy apps or browser tabs and plug in the charger (laptops slow down on battery saver).',
  });
}

/**
 * Start the webcam, load the hand model (both in parallel) and begin the
 * tracking loop. Any failure shows a friendly message with a Retry button;
 * the keyboard keeps working either way.
 * @param {string} [deviceId] a specific camera (from the switch button)
 */
async function startTracking(deviceId) {
  stopTracking();
  const session = trackingSession;
  preview.show();
  preview.showMessage('Starting camera…');
  setState({ cameraStatus: 'starting' });

  const trackerPromise = loadHandTracker();
  trackerPromise.catch(() => {}); // handled below; avoid "unhandled" warnings

  try {
    const onEnded = () => {
      if (session !== trackingSession) return;
      stopTracking();
      preview.showMessage('The camera was disconnected. Plug it back in, then press Retry.', { isError: true, showRetry: true });
      setState({ cameraStatus: 'error' });
    };
    const size = await startCamera(preview.video, { deviceId, onEnded });
    if (session !== trackingSession) return stopCamera(preview.video);
    currentCameraId = size.deviceId;
    cameras = await listCameras();
    preview.setCameraCount(cameras.length);
    console.info(`[main] camera: ${size.label}`);
    preview.setVideoSize(size.width, size.height);
    gestures.setAspect(size.width / size.height);

    preview.showMessage('Loading hand tracking model…');
    setState({ cameraStatus: 'loading-model' });
    let tracker;
    try {
      tracker = await trackerPromise;
    } catch (err) {
      console.error('[main] hand model failed to load:', err);
      throw new Error('The hand tracking model could not load. Refresh the page and try again.');
    }
    if (session !== trackingSession) return stopCamera(preview.video);

    preview.hideMessage();
    perfGuard.reset(); // fresh start at full resolution
    setState({ cameraStatus: 'ready' });
    console.info(`[main] hand tracking ready (${tracker.delegate}), camera ${size.width}×${size.height}`);
    trackingLoop = createTrackingLoop({ video: preview.video, tracker, onFrame: handleFrame });
    trackingLoop.start();
  } catch (err) {
    if (session !== trackingSession) return;
    stopCamera(preview.video);
    preview.showMessage(err.message, { isError: true, showRetry: true });
    setState({ cameraStatus: 'error' });
  }
}

/** Stop tracking and turn the camera off. */
function stopTracking() {
  trackingSession += 1;
  trackingLoop?.stop();
  trackingLoop = null;
  gestures.reset();
  stopCamera(preview.video);
  preview.clear();
  notice.hide('performance');
  setState({ cameraStatus: 'off', handDetected: false, fps: 0 });
}

// ---- Opening and closing a presentation ---------------------------------

/** Open a slide source (PDF or demo) and switch to the presenter view. */
function startPresentation(source) {
  currentSource?.destroy();
  currentSource = source;
  renderer.setSource(source);
  startScreen.hide();
  presenter.show(); // must be visible first so the stage has a real size
  setState({ screen: 'presenter' });
  drawing.reset(); // a new deck starts with no drawings
  slideNav.reset(source.count);
  startTracking();
  tutorial.startIfFirstTime(); // waits until the camera is ready
}

/** Close the presentation and go back to the start screen. */
function stopPresentation() {
  tutorial.stop();
  settingsPanel.close();
  stopTracking();
  laser.stop();
  preview.hide();
  exitFullscreen();
  renderer.reset();
  currentSource?.destroy();
  currentSource = null;
  presenter.hide();
  startScreen.show();
  setState({ screen: 'start', slideCount: 0, slideIndex: 0 });
}

/** Load a PDF chosen on the start screen. */
async function openPdf(file) {
  startScreen.setBusy(true, `Opening “${file.name}”…`);
  try {
    const source = await loadPdf(file);
    startScreen.setBusy(false);
    startPresentation(source);
  } catch (err) {
    startScreen.setBusy(false);
    startScreen.showError(err.message);
  }
}

/** Start the built-in demo deck. */
function openDemo() {
  startPresentation(createDemoSource());
}

// Whenever the slide changes, draw it (animated if moving next/prev).
// Each slide starts un-zoomed (reset first, so the new slide renders at 1×).
bus.on('slide:change', ({ index, direction }) => {
  zoom.reset({ animate: false });
  renderer.show(index, direction).catch((err) => {
    console.error('[main] could not render slide', index + 1, err);
  });
});

// When a zoom settles, re-render slide + drawings sharp at that zoom level.
bus.on('zoom:settled', ({ scale }) => {
  renderer.setDetail(scale);
  drawing.setDetail(scale);
});

// ---- Actions: the only way anything changes ----------------------------
registerAction(ACTIONS.NEXT_SLIDE, () => slideNav.next());
registerAction(ACTIONS.PREV_SLIDE, () => slideNav.prev());

registerAction(ACTIONS.TOGGLE_PAUSE, () => {
  const paused = !getState().paused;
  setState({ paused });
  return paused ? 'paused' : 'resumed';
});

registerAction(ACTIONS.TOGGLE_FULLSCREEN, () => toggleFullscreen());

registerAction(ACTIONS.TOGGLE_PREVIEW, () => {
  const previewVisible = !getState().previewVisible;
  setState({ previewVisible });
  return previewVisible ? 'shown' : 'hidden';
});

// Esc: close the settings panel, else leave fullscreen; a second Esc
// closes the presentation. The toolbar's ✕ passes { force: true }.
registerAction(ACTIONS.EXIT, (payload) => {
  if (payload?.force) {
    stopPresentation();
    return 'closed';
  }
  if (settingsPanel.close()) return 'settings-closed';
  if (isFullscreen()) {
    exitFullscreen();
    return 'fullscreen-exited';
  }
  // The browser itself already used this same Esc press to leave fullscreen.
  if (msSinceFullscreenExit() < 500) return false;
  stopPresentation();
  return 'closed';
});

// Use the next camera in the list and remember the choice for next time.
registerAction(ACTIONS.SWITCH_CAMERA, () => {
  if (cameras.length < 2) return false;
  const index = cameras.findIndex((c) => c.deviceId === currentCameraId);
  const next = cameras[(index + 1) % cameras.length];
  saveCameraId(next.deviceId);
  startTracking(next.deviceId);
  return next.label || 'Next camera';
});

registerAction(ACTIONS.CLEAR_DRAWINGS, () => drawing.clear());
registerAction(ACTIONS.RESET_ZOOM, () => zoom.reset());
registerAction(ACTIONS.SET_PEN_COLOR, (index) => drawing.setColor(index));

registerAction(ACTIONS.TOGGLE_SETTINGS, () => settingsPanel.toggle());

registerAction(ACTIONS.TOGGLE_DEBUG, () => {
  const debug = !getState().debug;
  setState({ debug });
  return debug ? 'on' : 'off';
});

// Shortcuts only work while presenting (not on the start screen).
initKeyboard({ isEnabled: () => getState().screen === 'presenter' });

// ---- Gestures → actions (same path as the keyboard) ---------------------
const fromGesture = { source: 'gesture' };
gestures.on('SWIPE_RIGHT', () => runAction(ACTIONS.NEXT_SLIDE, fromGesture));
gestures.on('SWIPE_LEFT', () => runAction(ACTIONS.PREV_SLIDE, fromGesture));
// Open palm: un-zoom first if zoomed in, otherwise clear the drawings.
gestures.on('PALM_HOLD', () =>
  runAction(zoom.isZoomed() ? ACTIONS.RESET_ZOOM : ACTIONS.CLEAR_DRAWINGS, fromGesture),
);
gestures.on('FIST_HOLD', () => runAction(ACTIONS.TOGGLE_PAUSE, fromGesture));
