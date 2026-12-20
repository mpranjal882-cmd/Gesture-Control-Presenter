/**
 * state.js
 * The single shared app state. Read it with getState(), change it with
 * setState(). Every change emits a "state:change" event on the bus so the
 * UI can react.
 */
import { bus } from './eventBus.js';

const state = {
  screen: 'start', // 'start' | 'presenter'
  slideIndex: 0,
  slideCount: 0,
  paused: false, // true = gesture control is OFF (keyboard still works)
  cameraStatus: 'off', // 'off' | 'starting' | 'loading-model' | 'ready' | 'error'
  handDetected: false,
  fps: 0, // hand-tracking frames processed per second
  previewVisible: true,
  debug: false, // D key: show raw gesture values on screen
  zoom: 1, // current slide zoom (1–3), rounded to one decimal
};

/** Return the current state object (treat it as read-only). */
export function getState() {
  return state;
}

/**
 * Merge `patch` into the state. Only keys whose value really changed are
 * reported, so listeners don't do useless work.
 */
export function setState(patch) {
  const changed = [];
  for (const key of Object.keys(patch)) {
    if (state[key] !== patch[key]) {
      state[key] = patch[key];
      changed.push(key);
    }
  }
  if (changed.length > 0) bus.emit('state:change', { state, changed });
}

/**
 * Call `fn(state)` whenever any of the given keys changes.
 * Returns an unsubscribe function.
 */
export function watchState(keys, fn) {
  return bus.on('state:change', ({ changed }) => {
    if (changed.some((key) => keys.includes(key))) fn(state);
  });
}
