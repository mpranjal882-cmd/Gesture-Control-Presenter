/**
 * slideRenderer.js
 * Shows slides on screen:
 *  - fits each slide inside the stage while keeping its aspect ratio
 *  - renders at the screen's pixel ratio so text stays sharp on high-DPI
 *  - pre-renders the next and previous slide so switching is instant
 *  - plays a 300 ms slide + fade transition between two stacked canvases
 *
 * It emits "viewport:resize" with the slide's on-screen size so the drawing
 * and laser layers can match it exactly.
 */
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';

/**
 * @param {object} els
 * @param {HTMLElement} els.stage        area the slide must fit inside
 * @param {HTMLElement} els.viewport     box sized to the slide; holds all layers
 * @param {HTMLCanvasElement[]} els.canvases two stacked canvases for transitions
 */
export function createSlideRenderer({ stage, viewport, canvases }) {
  const cfg = CONFIG.slides;
  let source = null;
  let cache = new Map(); // slide index → Promise<{ canvas, cssWidth, cssHeight }>
  let [front, back] = canvases;
  let currentIndex = -1;
  let showToken = 0; // increases on every show(); stale renders are ignored
  let viewportSize = { width: 0, height: 0 };
  let resizeTimer = 0;
  let detail = 1; // extra resolution while zoomed in (1 = normal)

  /** Pixel ratio used for rendering, capped to keep renders fast. */
  function pixelRatio() {
    return Math.min(window.devicePixelRatio || 1, cfg.maxPixelRatio);
  }

  /** Largest on-screen size for a page that fits the stage (aspect kept). */
  async function fitPage(index) {
    const page = await source.getPageSize(index);
    const pad = cfg.stagePaddingPx;
    const availableW = Math.max(1, stage.clientWidth - pad * 2);
    const availableH = Math.max(1, stage.clientHeight - pad * 2);
    const scale = Math.min(availableW / page.width, availableH / page.height);
    return {
      cssWidth: Math.max(1, Math.floor(page.width * scale)),
      cssHeight: Math.max(1, Math.floor(page.height * scale)),
    };
  }

  /**
   * Render slide `index` into its own off-screen canvas (once) and cache it.
   * Returns a promise so callers can await the finished render.
   */
  function renderSlide(index) {
    if (cache.has(index)) return cache.get(index);
    const src = source;

    const job = (async () => {
      const fit = await fitPage(index);
      let ratio = pixelRatio() * detail;
      const pixels = fit.cssWidth * fit.cssHeight * ratio * ratio;
      if (pixels > cfg.maxCanvasPixels) ratio *= Math.sqrt(cfg.maxCanvasPixels / pixels);

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(fit.cssWidth * ratio);
      canvas.height = Math.round(fit.cssHeight * ratio);
      await src.render(index, canvas);
      return { canvas, ...fit };
    })();

    // A failed render must not stay cached, so the next try starts fresh.
    job.catch(() => {
      if (cache.get(index) === job) cache.delete(index);
    });
    cache.set(index, job);
    return job;
  }

  /** Size the viewport box to the slide and tell the overlay layers. */
  function applyViewportSize(width, height) {
    if (viewportSize.width === width && viewportSize.height === height) return;
    viewportSize = { width, height };
    viewport.style.width = `${width}px`;
    viewport.style.height = `${height}px`;
    bus.emit('viewport:resize', { width, height });
  }

  /** Copy a pre-rendered slide into one of the visible canvases. */
  function paint(target, image) {
    if (target.width !== image.width || target.height !== image.height) {
      target.width = image.width;
      target.height = image.height;
    }
    const ctx = target.getContext('2d');
    ctx.clearRect(0, 0, target.width, target.height);
    ctx.drawImage(image, 0, 0);
  }

  /** Jump any running transition to its end state. */
  function finishAnimations() {
    for (const canvas of canvases) {
      for (const animation of canvas.getAnimations()) animation.finish();
    }
  }

  /**
   * Slide + fade: the old slide moves out and fades, the new one moves in.
   * direction = +1 for "next", -1 for "previous".
   */
  function animateSwap(outgoing, incoming, direction) {
    const shift = cfg.transitionOffsetPercent * direction;
    const timing = { duration: cfg.transitionMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };
    outgoing.animate(
      [
        { transform: 'translateX(0)', opacity: 1 },
        { transform: `translateX(${-shift}%)`, opacity: 0 },
      ],
      timing,
    );
    const anim = incoming.animate(
      [
        { transform: `translateX(${shift}%)`, opacity: 0 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      timing,
    );
    return anim.finished.catch(() => {});
  }

  /** Keep only the current slide and its neighbours in memory. */
  function pruneCache(index) {
    for (const key of cache.keys()) {
      if (Math.abs(key - index) > 1) cache.delete(key);
    }
  }

  /** Pre-render next, then previous slide (one at a time to avoid jank). */
  function prefetchAround(index) {
    if (detail > 1) return; // zoom resets on slide change, so don't waste work
    const token = showToken;
    const next = index + 1;
    const prev = index - 1;
    const step = (i) => (i >= 0 && i < source.count && token === showToken ? renderSlide(i) : null);
    Promise.resolve(step(next))
      .then(() => step(prev))
      .catch((err) => console.warn('[slideRenderer] prefetch failed:', err));
  }

  /**
   * Show slide `index`. direction: +1 next, -1 previous, 0 = no animation.
   * Fast repeated calls are safe: only the newest one wins.
   */
  async function show(index, direction = 0) {
    if (!source) return;
    const token = ++showToken;
    const slide = await renderSlide(index);
    if (token !== showToken) return; // a newer show() started meanwhile

    finishAnimations();
    applyViewportSize(slide.cssWidth, slide.cssHeight);
    paint(back, slide.canvas);

    const outgoing = front;
    front = back;
    back = outgoing;
    front.style.opacity = '1';
    back.style.opacity = '0';
    front.style.zIndex = '1';
    back.style.zIndex = '0';

    const animate = direction !== 0 && currentIndex !== -1;
    currentIndex = index;
    if (animate) await animateSwap(outgoing, front, direction);

    if (token === showToken) {
      pruneCache(index);
      prefetchAround(index);
    }
  }

  /**
   * Re-render the current slide at `scale`× resolution (called when a zoom
   * settles) so text stays sharp when zoomed in. No animation.
   */
  function setDetail(scale) {
    const next = Math.max(1, Math.round(scale * 2) / 2); // steps of 0.5
    if (next === detail) return;
    detail = next;
    cache = new Map();
    if (!source || currentIndex < 0) return;
    const token = ++showToken;
    const index = currentIndex;
    renderSlide(index)
      .then((slide) => {
        if (token === showToken) paint(front, slide.canvas);
      })
      .catch((err) => console.error('[slideRenderer] zoom re-render failed:', err));
  }

  /** Use a new slide source (PDF or demo) and forget old renders. */
  function setSource(newSource) {
    source = newSource;
    cache = new Map();
    currentIndex = -1;
    showToken += 1;
  }

  /** Clear everything (used when returning to the start screen). */
  function reset() {
    setSource(null);
    finishAnimations();
    for (const canvas of canvases) {
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.opacity = '0';
    }
    viewportSize = { width: 0, height: 0 };
  }

  // Re-render sharp slides when the window (or fullscreen) changes size.
  const observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!source || currentIndex < 0) return;
      cache = new Map();
      const index = currentIndex;
      currentIndex = -1; // so the re-render does not animate
      show(index, 0).catch((err) => console.error('[slideRenderer] resize render failed:', err));
    }, cfg.resizeDebounceMs);
  });
  observer.observe(stage);

  return {
    show,
    setSource,
    setDetail,
    reset,
    getViewportSize: () => ({ ...viewportSize }),
  };
}
