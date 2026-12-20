/**
 * actions.js
 * THE single place where user actions happen.
 *
 * Gestures and the keyboard never change the app directly — they both call
 * runAction(NAME). That guarantees every gesture has a keyboard fallback and
 * that feedback (toasts etc.) is shown the same way for both.
 *
 * main.js registers the real handler for each action with registerAction().
 */
import { bus } from './eventBus.js';

/** All action names in one list, so nobody mistypes a string. */
export const ACTIONS = Object.freeze({
  NEXT_SLIDE: 'nextSlide',
  PREV_SLIDE: 'prevSlide',
  CLEAR_DRAWINGS: 'clearDrawings',
  TOGGLE_PAUSE: 'togglePause',
  TOGGLE_FULLSCREEN: 'toggleFullscreen',
  EXIT: 'exit',
  TOGGLE_PREVIEW: 'togglePreview',
  TOGGLE_DEBUG: 'toggleDebug',
  RESET_ZOOM: 'resetZoom',
  SET_PEN_COLOR: 'setPenColor',
  SWITCH_CAMERA: 'switchCamera',
  TOGGLE_SETTINGS: 'toggleSettings',
});

const handlers = new Map();

/** Connect an action name to the function that performs it. */
export function registerAction(name, handler) {
  handlers.set(name, handler);
}

/**
 * Perform an action.
 * @param {string} name     one of ACTIONS
 * @param {object} options  { source: 'keyboard' | 'gesture' | 'ui', payload }
 * @returns {boolean} true if the action did something.
 *
 * A handler may return `false` to say "nothing happened" (e.g. "next" on the
 * last slide) — then no "action" event is emitted and no toast is shown.
 */
export function runAction(name, { source = 'ui', payload } = {}) {
  const handler = handlers.get(name);
  if (!handler) return false;

  let result;
  try {
    result = handler(payload);
  } catch (err) {
    console.error(`[actions] "${name}" failed:`, err);
    return false;
  }
  if (result === false) return false;

  bus.emit('action', { name, source, payload, result });
  return true;
}
