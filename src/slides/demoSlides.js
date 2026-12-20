/**
 * demoSlides.js
 * Five built-in slides drawn with the Canvas API (no image files needed).
 * Slide 1 introduces AirSlide; the next four each teach one gesture.
 *
 * Exposes the same "slide source" interface as pdfLoader.js:
 *   { name, count, getPageSize(i), render(i, canvas), destroy() }
 */
import { CONFIG } from '../core/config.js';

const W = CONFIG.demo.width;
const H = CONFIG.demo.height;
const C = CONFIG.colors;
const FONT = '"Inter Variable", Inter, "Segoe UI", system-ui, sans-serif';
const EMOJI_FONT = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

/** The text content of every demo slide. */
const SLIDES = [
  {
    intro: true,
    kicker: 'Welcome',
    title: 'AirSlide',
    subtitle: 'Present without touching anything.',
    body: [
      'Control your slides with simple hand gestures.',
      'AI hand tracking runs fully in your browser.',
      'Works offline. No video ever leaves your laptop.',
    ],
    emoji: ['✋'],
    hint: 'Press → or swipe your hand to continue',
  },
  {
    kicker: 'Gesture 1 · Swipe',
    title: 'Swipe to change slides',
    body: [
      'Move your hand quickly to the right → next slide.',
      'Move it to the left → previous slide.',
      'One swipe = one slide. Keep it flat and fast.',
    ],
    emoji: ['👋'],
    decoration: 'arrows',
    hint: 'Keyboard:  ← →   Space   PageUp / PageDown',
  },
  {
    kicker: 'Gesture 2 · Point',
    title: 'Point to highlight',
    body: [
      'Raise only your index finger.',
      'A red laser dot follows your fingertip.',
      'Show your audience exactly what you mean.',
    ],
    emoji: ['☝️'],
    decoration: 'laser',
    hint: 'Tip: keep your hand in the middle of the camera view',
  },
  {
    kicker: 'Gesture 3 · Pinch',
    title: 'Pinch to draw',
    body: [
      'Touch your thumb and index finger together.',
      'Move while pinching to draw on the slide.',
      'Open your fingers to lift the pen.',
    ],
    emoji: ['🤏'],
    decoration: 'scribble',
    hint: 'Keyboard:  1 – 4 change the pen colour',
  },
  {
    kicker: 'Gestures 4 & 5 · Hold',
    title: 'Hold to clear or pause',
    body: [
      'Open palm held for 1 second → clear drawings.',
      'Fist held for 1 second → pause / resume gestures.',
      'A ring fills up while you hold, so you know it is working.',
    ],
    emoji: ['🖐️', '✊'],
    hint: 'Keyboard:  C = clear   P = pause   F = fullscreen',
  },
];

let fontsReady = null;

/** Make sure Inter is loaded before drawing, otherwise canvas falls back. */
function ensureFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all([
      document.fonts.load(`800 96px ${FONT}`),
      document.fonts.load(`600 30px ${FONT}`),
      document.fonts.load(`400 38px ${FONT}`),
    ]).catch(() => {}); // a missing font must never block the slides
  }
  return fontsReady;
}

/** Split `text` into lines no wider than `maxWidth` (uses the current font). */
function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Draw a rectangle with rounded corners as the current path. */
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Accent colour with a custom opacity (accent is #6C5CE7 = 108,92,231). */
const accent = (alpha) => `rgba(108, 92, 231, ${alpha})`;

/** Dark background, soft purple glows and a faint grid. */
function drawBackground(ctx) {
  ctx.fillStyle = C.background;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(1480, 260, 0, 1480, 260, 950);
  glow.addColorStop(0, accent(0.32));
  glow.addColorStop(1, accent(0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(150, 1050, 0, 150, 1050, 700);
  glow2.addColorStop(0, accent(0.14));
  glow2.addColorStop(1, accent(0));
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 80) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y <= H; y += 80) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();
}

/** Brand mark top-left and page number top-right. */
function drawHeader(ctx, index) {
  ctx.textBaseline = 'middle';
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  ctx.arc(132, 110, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = C.text;
  ctx.fillText('AirSlide', 156, 110);
  const brandWidth = ctx.measureText('AirSlide').width;
  ctx.font = `400 26px ${FONT}`;
  ctx.fillStyle = C.textDim;
  ctx.fillText('by Solvix Lab', 156 + brandWidth + 14, 111);

  ctx.textAlign = 'right';
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText(`${String(index + 1).padStart(2, '0')} / ${String(SLIDES.length).padStart(2, '0')}`, W - 120, 110);
}

/** Big glowing circle on the right with the gesture emoji inside. */
function drawVisual(ctx, slide) {
  const cx = 1440;
  const cy = 560;

  ctx.save();
  ctx.setLineDash([6, 14]);
  ctx.strokeStyle = accent(0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 340, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const fill = ctx.createRadialGradient(cx, cy - 60, 20, cx, cy, 280);
  fill.addColorStop(0, accent(0.38));
  fill.addColorStop(1, accent(0.06));
  ctx.fillStyle = fill;
  ctx.shadowColor = accent(0.7);
  ctx.shadowBlur = 80;
  ctx.beginPath();
  ctx.arc(cx, cy, 270, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = accent(0.8);
  ctx.lineWidth = 3;
  ctx.stroke();

  // Emoji: one big, or two side by side.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (slide.emoji.length === 1) {
    ctx.font = `230px ${EMOJI_FONT}`;
    ctx.fillText(slide.emoji[0], cx, cy + 10);
  } else {
    ctx.font = `160px ${EMOJI_FONT}`;
    ctx.fillText(slide.emoji[0], cx - 105, cy + 10);
    ctx.fillText(slide.emoji[1], cx + 105, cy + 10);
  }

  drawDecoration(ctx, slide.decoration, cx, cy);
}

/** Small extra illustration per gesture (arrows, laser dot, scribble). */
function drawDecoration(ctx, type, cx, cy) {
  if (type === 'arrows') {
    ctx.font = `700 90px ${FONT}`;
    ctx.fillStyle = C.accentLight;
    ctx.fillText('‹', cx - 400, cy);
    ctx.fillText('›', cx + 400, cy);
  } else if (type === 'laser') {
    const x = cx + 230;
    const y = cy - 250;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 46);
    g.addColorStop(0, 'rgba(255, 70, 70, 1)');
    g.addColorStop(0.35, 'rgba(255, 40, 40, 0.7)');
    g.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 46, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'scribble') {
    ctx.strokeStyle = C.accentLight;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.shadowColor = accent(0.9);
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(cx - 260, cy + 330);
    ctx.bezierCurveTo(cx - 120, cy + 250, cx - 40, cy + 420, cx + 90, cy + 330);
    ctx.bezierCurveTo(cx + 170, cy + 270, cx + 220, cy + 340, cx + 280, cy + 300);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

/** Kicker, title, body bullets and the keyboard hint chip on the left. */
function drawText(ctx, slide) {
  const x = 120;
  const maxWidth = 960;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Kicker (small accent label)
  ctx.font = `600 30px ${FONT}`;
  ctx.fillStyle = C.accentLight;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillText(slide.kicker.toUpperCase(), x, slide.intro ? 300 : 330);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  let y;
  if (slide.intro) {
    // Large gradient wordmark + subtitle
    ctx.font = `800 170px ${FONT}`;
    const grad = ctx.createLinearGradient(x, 0, x + 820, 0);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, C.accentLight);
    ctx.fillStyle = grad;
    ctx.fillText(slide.title, x - 6, 470);
    ctx.font = `600 50px ${FONT}`;
    ctx.fillStyle = C.text;
    ctx.fillText(slide.subtitle, x, 560);
    y = 660;
  } else {
    ctx.font = `800 92px ${FONT}`;
    ctx.fillStyle = C.text;
    const lines = wrapText(ctx, slide.title, maxWidth);
    y = 440;
    for (const line of lines) {
      ctx.fillText(line, x, y);
      y += 104;
    }
    y += 10;
  }

  // Bullets
  ctx.font = `400 38px ${FONT}`;
  for (const item of slide.body) {
    for (const [i, line] of wrapText(ctx, item, maxWidth - 50).entries()) {
      if (i === 0) {
        ctx.fillStyle = C.accent;
        ctx.beginPath();
        ctx.arc(x + 9, y - 13, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = C.textDim;
      ctx.fillText(line, x + 40, y);
      y += 58;
    }
    y += 8;
  }

  // Hint chip at the bottom
  ctx.font = `500 28px ${FONT}`;
  const textWidth = ctx.measureText(slide.hint).width;
  roundedRect(ctx, x, 920, textWidth + 56, 64, 32);
  ctx.fillStyle = accent(0.12);
  ctx.fill();
  ctx.strokeStyle = accent(0.55);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = C.text;
  ctx.textBaseline = 'middle';
  ctx.fillText(slide.hint, x + 28, 953);
}

/** Create the demo slide source used by "Use Demo Slides". */
export function createDemoSource() {
  return {
    name: 'Demo slides',
    count: SLIDES.length,

    async getPageSize() {
      return { width: W, height: H };
    },

    /** Draw slide `index` scaled to fill `canvas` (already sized). */
    async render(index, canvas) {
      await ensureFonts();
      const ctx = canvas.getContext('2d');
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      const slide = SLIDES[index];
      drawBackground(ctx);
      drawHeader(ctx, index);
      drawVisual(ctx, slide);
      drawText(ctx, slide);
    },

    destroy() {},
  };
}
