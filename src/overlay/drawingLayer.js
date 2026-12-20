/**
 * drawingLayer.js
 * Air drawing: while the presenter pinches, a smooth line follows the pinch.
 *
 *  - Lines use quadratic curves through the midpoints of the tracked points,
 *    which turns the jittery 30 fps samples into a smooth stroke.
 *  - Only the newest piece of the line is drawn each frame (cheap).
 *  - Strokes are stored per slide in slide-relative coordinates (0–1), so
 *    they come back when you return to a slide and survive window resizes.
 */
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';
import { cameraToSlide } from './coordinateMapper.js';

const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/**
 * @param {object} deps
 * @param {HTMLCanvasElement} deps.canvas  the drawing layer
 * @param {{ on: Function }} deps.engine   the gesture engine
 * @param {(p: {x,y}) => {x,y}} [deps.toContent] converts a slide point to
 *        zoomed-content space (from slideZoom.js), so you can draw while zoomed
 * @param {() => number} [deps.getScale] current zoom, so lines drawn while
 *        zoomed in look as thick as normal ones on screen
 */
export function createDrawingLayer({ canvas, engine, toContent = (p) => p, getScale = () => 1 }) {
  const cfg = CONFIG.pen;
  const ctx = canvas.getContext('2d');
  const strokesBySlide = new Map(); // slide index → [{ color, width, points }]
  let slideIndex = 0;
  let current = null; // the stroke being drawn right now
  let colorIndex = 0;
  let cssWidth = 0;
  let cssHeight = 0;
  let ratio = 1;
  let detail = 1; // extra resolution while zoomed in
  let clearing = null; // running fade-out animation

  /** Strokes of the current slide (created on first use). */
  function slideStrokes(index = slideIndex) {
    if (!strokesBySlide.has(index)) strokesBySlide.set(index, []);
    return strokesBySlide.get(index);
  }

  /** Slide-relative point → canvas CSS pixels. */
  const px = (p) => [p.x * cssWidth, p.y * cssHeight];

  /** Set up colour and width for drawing `stroke`. */
  function applyStyle(stroke) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.strokeStyle = stroke.color;
    ctx.fillStyle = stroke.color;
    ctx.lineWidth = Math.max(0.75, stroke.width * cssWidth);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  /** A single tap (no movement) becomes a round dot. */
  function drawDot(stroke, p) {
    applyStyle(stroke);
    ctx.beginPath();
    ctx.arc(...px(p), ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  /** Draw a whole stroke (used when redrawing a slide). */
  function drawStroke(stroke) {
    const pts = stroke.points;
    if (pts.length === 0) return;
    if (pts.length === 1) return drawDot(stroke, pts[0]);
    applyStyle(stroke);
    ctx.beginPath();
    ctx.moveTo(...px(pts[0]));
    for (let i = 1; i < pts.length - 1; i += 1) {
      ctx.quadraticCurveTo(...px(pts[i]), ...px(mid(pts[i], pts[i + 1])));
    }
    ctx.lineTo(...px(pts[pts.length - 1]));
    ctx.stroke();
  }

  /**
   * Draw only the newest piece after point k was added: a curve from the
   * previous midpoint, bending through point k-1, to the new midpoint.
   * Piece by piece this produces exactly the same line as drawStroke().
   */
  function drawLatestPiece(stroke) {
    const pts = stroke.points;
    const k = pts.length - 1;
    if (k < 1) return;
    applyStyle(stroke);
    ctx.beginPath();
    if (k === 1) {
      ctx.moveTo(...px(pts[0]));
      ctx.lineTo(...px(mid(pts[0], pts[1])));
    } else {
      ctx.moveTo(...px(mid(pts[k - 2], pts[k - 1])));
      ctx.quadraticCurveTo(...px(pts[k - 1]), ...px(mid(pts[k - 1], pts[k])));
    }
    ctx.stroke();
  }

  /** Clear the canvas and draw every stroke of the current slide. */
  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const stroke of slideStrokes()) drawStroke(stroke);
    if (current) drawStroke(current);
  }

  /** Match the canvas to the slide's on-screen size, then redraw. */
  function resize({ width, height }) {
    cssWidth = width;
    cssHeight = height;
    ratio = Math.min(window.devicePixelRatio || 1, 2) * detail;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    redraw();
  }

  // ---- Strokes ------------------------------------------------------------

  function beginStroke() {
    current = { color: cfg.colors[colorIndex].value, width: cfg.widthRatio / getScale(), points: [], slide: slideIndex };
  }

  function addPoint(point) {
    if (!current) return;
    const p = toContent(cameraToSlide(point));
    const last = current.points[current.points.length - 1];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < cfg.minPointDistance) return;
    current.points.push(p);
    drawLatestPiece(current);
  }

  /** Finish the line: draw its last bit and store it with its slide. */
  function endStroke() {
    if (!current) return;
    const stroke = current;
    current = null;
    const pts = stroke.points;
    if (pts.length === 0) return;
    slideStrokes(stroke.slide).push(stroke);
    if (stroke.slide !== slideIndex) return; // slide changed mid-stroke
    if (pts.length === 1) drawDot(stroke, pts[0]);
    else {
      applyStyle(stroke);
      ctx.beginPath();
      ctx.moveTo(...px(mid(pts[pts.length - 2], pts[pts.length - 1])));
      ctx.lineTo(...px(pts[pts.length - 1]));
      ctx.stroke();
    }
  }

  engine.on('PINCH_START', beginStroke);
  engine.on('PINCH_MOVE', addPoint);
  engine.on('PINCH_END', endStroke);

  // Changing slide: finish any line, then show the new slide's drawings.
  bus.on('slide:change', ({ index }) => {
    endStroke();
    clearing?.finish();
    slideIndex = index;
    redraw();
  });
  bus.on('viewport:resize', resize);

  // ---- Public API (used through actions.js) -------------------------------
  return {
    /**
     * Fade out and delete the current slide's drawings.
     * Returns false if there was nothing to clear (so no toast is shown).
     */
    clear() {
      if (slideStrokes().length === 0 && !current) return false;
      const index = slideIndex;
      current = null;
      clearing?.finish();
      clearing = canvas.animate([{ opacity: 1 }, { opacity: 0 }], { duration: cfg.clearFadeMs, easing: 'ease-out' });
      clearing.onfinish = () => {
        clearing = null;
        strokesBySlide.set(index, []);
        if (index === slideIndex) redraw();
      };
      return true;
    },

    /** Choose pen colour 0–3 (keys 1–4) for the next line. Returns its name. */
    setColor(index) {
      if (!cfg.colors[index]) return false;
      colorIndex = index;
      return cfg.colors[index].name;
    },

    /** Redraw at `scale`× resolution so lines stay sharp when zoomed in. */
    setDetail(scale) {
      const next = Math.max(1, Math.round(scale * 2) / 2);
      if (next === detail) return;
      detail = next;
      if (cssWidth > 0) resize({ width: cssWidth, height: cssHeight });
    },

    /** Forget every drawing (a new presentation was opened). */
    reset() {
      current = null;
      strokesBySlide.clear();
      slideIndex = 0;
      redraw();
    },
  };
}
