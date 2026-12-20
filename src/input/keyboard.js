/**
 * keyboard.js
 * Keyboard fallback for every action. Each key simply calls runAction(),
 * exactly like the matching gesture does.
 */
import { ACTIONS, runAction } from '../core/actions.js';

/** key → [action, payload]. Letter keys are matched lower-case. */
const KEY_MAP = {
  ArrowRight: [ACTIONS.NEXT_SLIDE],
  ArrowDown: [ACTIONS.NEXT_SLIDE],
  PageDown: [ACTIONS.NEXT_SLIDE],
  ' ': [ACTIONS.NEXT_SLIDE],
  ArrowLeft: [ACTIONS.PREV_SLIDE],
  ArrowUp: [ACTIONS.PREV_SLIDE],
  PageUp: [ACTIONS.PREV_SLIDE],
  f: [ACTIONS.TOGGLE_FULLSCREEN],
  Escape: [ACTIONS.EXIT],
  c: [ACTIONS.CLEAR_DRAWINGS],
  p: [ACTIONS.TOGGLE_PAUSE],
  h: [ACTIONS.TOGGLE_PREVIEW],
  d: [ACTIONS.TOGGLE_DEBUG],
  z: [ACTIONS.RESET_ZOOM],
  k: [ACTIONS.SWITCH_CAMERA],
  1: [ACTIONS.SET_PEN_COLOR, 0],
  2: [ACTIONS.SET_PEN_COLOR, 1],
  3: [ACTIONS.SET_PEN_COLOR, 2],
  4: [ACTIONS.SET_PEN_COLOR, 3],
};

/** Navigation keys may auto-repeat when held; toggles must not. */
const REPEATABLE = new Set([ACTIONS.NEXT_SLIDE, ACTIONS.PREV_SLIDE]);

/** True if the user is typing in a form field (then we ignore shortcuts). */
function isTyping(target) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  );
}

/**
 * Start listening for shortcuts.
 * @param {() => boolean} isEnabled  shortcuts work only while this returns true
 */
export function initKeyboard({ isEnabled }) {
  window.addEventListener('keydown', (event) => {
    if (!isEnabled() || isTyping(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return; // keep browser shortcuts

    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const entry = KEY_MAP[key];
    if (!entry) return;

    const [action, payload] = entry;
    event.preventDefault(); // e.g. stop Space from scrolling or clicking a button
    if (event.repeat && !REPEATABLE.has(action)) return;
    runAction(action, { source: 'keyboard', payload });
  });
}
