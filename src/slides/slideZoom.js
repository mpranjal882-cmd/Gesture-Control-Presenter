/**
 * slideZoom.js
 * Applies two-hand zoom (1×–3×) to the slide and its drawings.
 *
 * It works like pinch-zoom on a phone: the spot between your hands when the
 * zoom starts stays between your hands, so you can zoom AND move the slide
 * at the same time. The zoom stays when you let go; open-palm hold or Z
 * resets it. The laser layer is not zoomed (it always follows your finger).
 *
 * Math: screen = translate + content × scale   (all in slide units 0–1)
 */
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';
import { setState } from '../core/state.js';
import { cameraToSlide } from '../overlay/coordinateMapper.js';

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * @param {object} deps
 * @param {HTMLElement} deps.content   wrapper holding the slide + drawing canvases
 * @param {{ on: Function }} deps.engine  the gesture engine
 */
export function createSlideZoom({ content, engine }) {
  const cfg = CONFIG.gestures.zoom;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let start = null; // { scale, distance, anchor } captured at ZOOM_START

  /** Keep the slide covering the whole viewport (no empty borders). */
  function clampPan() {
    tx = clamp(tx, 1 - scale, 0);
    ty = clamp(ty, 1 - scale, 0);
  }

  /** Write the transform to the DOM (GPU-composited, very cheap). */
  function apply() {
    content.style.transform = `translate(${tx * 100}%, ${ty * 100}%) scale(${scale})`;
    setState({ zoom: Math.round(scale * 10) / 10 });
  }

  /** Tell the renderers the zoom settled, so they re-render sharp. */
  function announceSettled() {
    bus.emit('zoom:settled', { scale });
  }

  engine.on('ZOOM_START', ({ center, distance }) => {
    content.classList.remove('is-animating');
    const m = cameraToSlide(center);
    // The slide point currently under the hands' midpoint.
    start = { scale, distance, anchor: { x: (m.x - tx) / scale, y: (m.y - ty) / scale } };
  });

  engine.on('ZOOM_MOVE', ({ center, distance }) => {
    if (!start) return;
    const m = cameraToSlide(center);
    scale = clamp(start.scale * (distance / start.distance), cfg.min, cfg.max);
    // Keep the anchored slide point under the hands' midpoint.
    tx = m.x - start.anchor.x * scale;
    ty = m.y - start.anchor.y * scale;
    clampPan();
    apply();
  });

  engine.on('ZOOM_END', () => {
    start = null;
    announceSettled();
  });

  /**
   * Back to 1×. `animate` adds a short smooth transition.
   * Returns false if the slide was not zoomed (nothing to do).
   */
  function reset({ animate = true } = {}) {
    if (scale === 1 && tx === 0 && ty === 0) return false;
    start = null;
    scale = 1;
    tx = 0;
    ty = 0;
    if (animate) {
      content.style.transitionDuration = `${cfg.resetAnimationMs}ms`;
      content.classList.add('is-animating');
      setTimeout(() => content.classList.remove('is-animating'), cfg.resetAnimationMs);
    }
    apply();
    announceSettled();
    return true;
  }

  return {
    reset,
    isZoomed: () => scale > 1.001,
    getScale: () => scale,
    /** Convert a slide point (0–1 on screen) to the zoomed content's own 0–1 space. */
    toContent: (p) => ({ x: (p.x - tx) / scale, y: (p.y - ty) / scale }),
  };
}
