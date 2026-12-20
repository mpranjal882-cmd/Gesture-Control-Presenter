/**
 * laserPointer.js
 * A glowing laser dot with a short fading trail, drawn on its own canvas on
 * top of the slide.
 *
 * Smoothness comes from two steps:
 *  1. the gesture engine already smooths the fingertip (One-Euro filter)
 *  2. here the dot glides toward each new position at screen refresh rate,
 *     so on a 60 Hz screen it moves smoothly between the 30 camera frames.
 * The canvas is only redrawn while the laser is visible.
 */
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';
import { cameraToSlide } from './coordinateMapper.js';

/** "#FF3030" → "255, 48, 48" (for rgba() strings). */
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
}

/**
 * @param {object} deps
 * @param {HTMLCanvasElement} deps.canvas  the laser layer
 * @param {{ on: Function }} deps.engine   the gesture engine
 */
export function createLaserPointer({ canvas, engine }) {
  const cfg = CONFIG.laser;
  const ctx = canvas.getContext('2d');
  let rgb = hexToRgb(cfg.color);
  let cssWidth = 0;
  let cssHeight = 0;
  let ratio = 1;

  let active = false; // currently pointing?
  let target = null; // latest position from the engine (slide 0–1)
  let shown = null; // position currently drawn (glides toward target)
  let trail = []; // recent drawn positions: { x, y, t }
  let fadeStart = 0; // when pointing stopped (for the fade-out)
  let rafId = 0;
  let lastTime = 0;

  /** Match the canvas to the slide's on-screen size (sharp on high-DPI). */
  function resize({ width, height }) {
    cssWidth = width;
    cssHeight = height;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }

  /** Make sure the draw loop is running. */
  function wake() {
    if (!rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  /** One screen frame: move the dot, update the trail and draw. */
  function frame(now) {
    const dt = Math.min(now - lastTime, 100);
    lastTime = now;

    if (active && target) {
      if (!shown) shown = { ...target };
      // Exponential glide: covers ~63% of the remaining distance every followMs.
      const k = 1 - Math.exp(-dt / cfg.followMs);
      shown.x += (target.x - shown.x) * k;
      shown.y += (target.y - shown.y) * k;
      trail.push({ x: shown.x, y: shown.y, t: now });
    }
    trail = trail.filter((p) => now - p.t <= cfg.trailMs);

    const fade = active ? 1 : 1 - (now - fadeStart) / cfg.fadeOutMs;
    draw(now, Math.max(0, fade));

    if (active || fade > 0) {
      rafId = requestAnimationFrame(frame);
    } else {
      rafId = 0;
      shown = null;
      trail = [];
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  /** Draw the fading tail and the glowing dot. `fade` 0–1 = overall opacity. */
  function draw(now, fade) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!shown || fade <= 0) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // Tail: older points are thinner and more transparent.
    ctx.lineCap = 'round';
    for (let i = 1; i < trail.length; i += 1) {
      const age = (now - trail[i].t) / cfg.trailMs; // 0 = newest, 1 = oldest
      const strength = (1 - age) * fade;
      ctx.strokeStyle = `rgba(${rgb}, ${0.55 * strength})`;
      ctx.lineWidth = cfg.radiusPx * 1.6 * (1 - age * 0.7);
      ctx.beginPath();
      ctx.moveTo(trail[i - 1].x * cssWidth, trail[i - 1].y * cssHeight);
      ctx.lineTo(trail[i].x * cssWidth, trail[i].y * cssHeight);
      ctx.stroke();
    }

    // Dot: soft halo + bright core with a white centre.
    const x = shown.x * cssWidth;
    const y = shown.y * cssHeight;
    const halo = ctx.createRadialGradient(x, y, 0, x, y, cfg.glowPx);
    halo.addColorStop(0, `rgba(${rgb}, ${0.55 * fade})`);
    halo.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, cfg.glowPx, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(x, y, 0, x, y, cfg.radiusPx);
    core.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
    core.addColorStop(0.35, `rgba(${rgb}, ${fade})`);
    core.addColorStop(1, `rgba(${rgb}, ${0.85 * fade})`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, cfg.radiusPx, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Gesture events -----------------------------------------------------
  engine.on('POINT_START', () => {
    active = true;
    target = null;
    shown = null; // appear exactly at the finger, no fly-in
    trail = [];
    wake();
  });
  engine.on('POINT_MOVE', (point) => {
    target = cameraToSlide(point);
    wake();
  });
  engine.on('POINT_END', () => {
    if (!active) return;
    active = false;
    fadeStart = performance.now();
    wake();
  });

  bus.on('viewport:resize', resize);

  return {
    /** Change the laser colour (used by the settings panel). */
    setColor(hex) {
      rgb = hexToRgb(hex);
    },
    /** Hide immediately (e.g. presentation closed). */
    stop() {
      active = false;
      fadeStart = -Infinity;
      wake();
    },
  };
}
