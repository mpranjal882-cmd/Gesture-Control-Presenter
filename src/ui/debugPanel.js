/**
 * debugPanel.js
 * D key: shows what the gesture engine "sees" — raw and stable pose, finger
 * values and the numbers each threshold is compared against. Use it to tune
 * the values in config.js for your camera and lighting.
 *
 * It reads the engine 10× per second only while visible, so it costs
 * nothing when hidden.
 */
import { CONFIG } from '../core/config.js';
import { getState, watchState } from '../core/state.js';

const REFRESH_MS = 100;

/** Format a number with a fixed number of decimals and a sign. */
const fmt = (value, digits = 2) => (value === null || value === undefined ? '—' : (value >= 0 ? '+' : '') + value.toFixed(digits));

/** CSS class for a finger value: extended / curled / in-between. */
function fingerClass(finger, value) {
  const g = CONFIG.gestures;
  if (finger === 'thumb') return value > g.thumb.openMin ? 'is-on' : 'is-mid';
  if (value > g.finger.extendedMin) return 'is-on';
  if (value < g.finger.curledMax) return 'is-off';
  return 'is-mid';
}

/** @param {{ getDebugInfo: Function }} engine  the gesture engine */
export function createDebugPanel(engine) {
  const root = document.getElementById('debug-panel');
  const g = CONFIG.gestures;
  let timer = 0;

  /** Rebuild the panel's contents from the latest engine numbers. */
  function render() {
    const info = engine.getDebugInfo();
    const state = getState();
    const ext = info.extension;
    const fingers = ext
      ? ['thumb', 'index', 'middle', 'ring', 'pinky']
          .map((f) => `<span class="${fingerClass(f, ext[f])}">${f[0].toUpperCase()} ${fmt(ext[f])}</span>`)
          .join(' ')
      : '—';
    const pinchOn = info.pinchDistance !== null && info.pinchDistance < g.pinch.onDistance;

    root.innerHTML = `
      <div class="debug-panel__title">Gesture debug <span>D to close</span></div>
      <div><b>Raw</b> ${info.raw} <b>Stable</b> <span class="is-on">${info.stable}</span>${info.paused ? ' <span class="is-off">PAUSED</span>' : ''}</div>
      <div><b>Hands</b> ${info.hands} <b>Size</b> ${info.size.toFixed(3)} <b>FPS</b> ${state.fps}</div>
      <div><b>Fingers</b> ${fingers}</div>
      <div class="debug-panel__hint">extended &gt; ${g.finger.extendedMin} · curled &lt; ${g.finger.curledMax} · thumb open &gt; ${g.thumb.openMin}</div>
      <div><b>Pinch</b> <span class="${pinchOn ? 'is-on' : ''}">${fmt(info.pinchDistance)}</span> <span class="debug-panel__hint">on &lt; ${g.pinch.onDistance} · off &gt; ${g.pinch.offDistance}</span></div>
      <div><b>Swipe</b> dx ${fmt(info.swipe.dx)} dy ${fmt(info.swipe.dy)} <span class="debug-panel__hint">need |dx| &gt; ${g.swipe.minDistance}</span>${info.swipe.cooldownLeft > 0 ? ` <span class="is-mid">cooldown ${Math.round(info.swipe.cooldownLeft)} ms</span>` : ''}</div>
      <div><b>Hold</b> palm ${Math.round(info.hold.PALM * 100)}% · fist ${Math.round(info.hold.FIST * 100)}%</div>`;
  }

  /** Show / hide when state.debug changes. */
  watchState(['debug'], (state) => {
    root.hidden = !state.debug;
    clearInterval(timer);
    if (state.debug) {
      render();
      timer = setInterval(render, REFRESH_MS);
    }
  });
}
