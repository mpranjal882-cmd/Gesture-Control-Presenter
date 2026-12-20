/**
 * cameraPreview.js
 * The small mirrored webcam box (bottom-right) with the 21-point hand
 * skeleton drawn on top. It can be dragged anywhere, hidden with H, and
 * shows friendly status / error messages with a Retry button.
 */
import { CONFIG } from '../core/config.js';
import { getState, watchState } from '../core/state.js';

/** Pairs of landmark indexes that form the bones of the hand. */
const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4], // thumb
  [0, 5], [5, 6], [6, 7], [7, 8], // index
  [5, 9], [9, 10], [10, 11], [11, 12], // middle
  [9, 13], [13, 14], [14, 15], [15, 16], // ring
  [13, 17], [17, 18], [18, 19], [19, 20], // pinky
  [0, 17], // palm edge
];
const FINGERTIPS = new Set([4, 8, 12, 16, 20]);
const HAND_COLORS = ['#A29BFE', '#55EFC4']; // first hand, second hand

/**
 * @param {object} options
 * @param {() => void} options.onRetry   called when the Retry button is pressed
 * @param {() => void} options.onSwitch  called when the switch-camera button is pressed
 */
export function createCameraPreview({ onRetry, onSwitch }) {
  const root = document.getElementById('camera-preview');
  const video = document.getElementById('camera-video');
  const canvas = document.getElementById('camera-skeleton');
  const message = document.getElementById('camera-message');
  const messageText = document.getElementById('camera-message-text');
  const retryButton = document.getElementById('camera-retry');
  const ctx = canvas.getContext('2d');

  let aspect = 4 / 3;
  let position = null; // { left, top } once the user drags the box
  let hadHands = false;
  let skeletonVisible = true; // Settings → "Show hand skeleton"
  let drawScale = 1; // canvas pixels per CSS pixel

  const switchButton = document.getElementById('camera-switch');

  retryButton.addEventListener('click', () => onRetry());
  switchButton.addEventListener('click', () => onSwitch());

  // ---- Size ---------------------------------------------------------------

  /** Size the box and the skeleton canvas to match the camera's shape. */
  function applySize() {
    // Smaller on narrow screens so it never covers half the slide.
    const width = Math.round(Math.min(CONFIG.preview.widthPx, window.innerWidth * 0.32));
    const height = Math.round(width / aspect);
    root.style.width = `${width}px`;
    root.style.height = `${height}px`;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    drawScale = ratio;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    clampPosition();
  }

  /** Tell the preview the real camera size (it may not be exactly 4:3). */
  function setVideoSize(width, height) {
    if (width > 0 && height > 0) aspect = width / height;
    applySize();
  }

  // ---- Dragging -----------------------------------------------------------

  /** Keep the box fully inside the window. */
  function clampPosition() {
    if (!position) return;
    const margin = 8;
    const maxLeft = window.innerWidth - root.offsetWidth - margin;
    const maxTop = window.innerHeight - root.offsetHeight - margin;
    position.left = Math.max(margin, Math.min(maxLeft, position.left));
    position.top = Math.max(margin, Math.min(maxTop, position.top));
    root.style.left = `${position.left}px`;
    root.style.top = `${position.top}px`;
    root.style.right = 'auto';
    root.style.bottom = 'auto';
  }

  let drag = null;
  root.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const rect = root.getBoundingClientRect();
    drag = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    root.setPointerCapture(event.pointerId);
    root.classList.add('is-dragging');
  });
  root.addEventListener('pointermove', (event) => {
    if (!drag) return;
    position = { left: event.clientX - drag.dx, top: event.clientY - drag.dy };
    clampPosition();
  });
  const endDrag = () => {
    drag = null;
    root.classList.remove('is-dragging');
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);
  window.addEventListener('resize', () => applySize());

  // ---- Status messages ----------------------------------------------------

  /** Show a message over the preview; `showRetry` adds the Retry button. */
  function showMessage(text, { isError = false, showRetry = false } = {}) {
    messageText.textContent = text;
    message.hidden = false;
    message.classList.toggle('is-error', isError);
    retryButton.hidden = !showRetry;
    root.classList.toggle('has-error', isError);
  }

  function hideMessage() {
    message.hidden = true;
    root.classList.remove('has-error');
  }

  // ---- Skeleton -----------------------------------------------------------

  /** Erase the skeleton canvas. */
  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  /**
   * Draw every detected hand. Landmarks are 0–1 in camera space; the whole
   * box is mirrored with CSS, so we draw un-mirrored here.
   */
  function drawHands(hands) {
    if (!getState().previewVisible || !skeletonVisible) return;
    if (hands.length === 0) {
      if (hadHands) clear(); // only clear once when the hand disappears
      hadHands = false;
      return;
    }
    hadHands = true;
    clear();
    const w = canvas.width;
    const h = canvas.height;
    const scale = drawScale;

    hands.forEach((hand, handIndex) => {
      const color = HAND_COLORS[handIndex % HAND_COLORS.length];
      const pts = hand.landmarks;

      ctx.strokeStyle = color;
      ctx.lineWidth = 2 * scale;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      for (const [a, b] of BONES) {
        ctx.moveTo(pts[a].x * w, pts[a].y * h);
        ctx.lineTo(pts[b].x * w, pts[b].y * h);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      for (let i = 0; i < pts.length; i += 1) {
        const tip = FINGERTIPS.has(i);
        ctx.fillStyle = tip ? color : '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pts[i].x * w, pts[i].y * h, (tip ? 3.2 : 2.2) * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  // ---- Visibility ---------------------------------------------------------

  /** Show or hide the box (H key). Tracking keeps running while hidden. */
  watchState(['previewVisible'], (state) => {
    root.classList.toggle('is-hidden', !state.previewVisible);
    if (!state.previewVisible) clear();
  });
  watchState(['paused'], (state) => root.classList.toggle('is-paused', state.paused));

  applySize();

  return {
    video,
    setVideoSize,
    drawHands,
    clear,
    showMessage,
    hideMessage,
    /** Turn the skeleton overlay on/off (the video stays visible). */
    setSkeletonVisible(visible) {
      skeletonVisible = visible;
      if (!visible) clear();
    },
    /** Show the switch-camera button only when there is more than one camera. */
    setCameraCount(count) {
      switchButton.hidden = count < 2;
    },
    show: () => {
      root.hidden = false;
      clampPosition();
    },
    hide: () => {
      root.hidden = true;
      clear();
    },
  };
}
