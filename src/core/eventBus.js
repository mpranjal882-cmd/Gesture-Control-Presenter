/**
 * eventBus.js
 * A tiny publish/subscribe helper. Modules talk through events instead of
 * importing each other, which keeps every file independent.
 */

/**
 * Create a new event emitter.
 * on(event, fn)  → subscribe; returns a function that unsubscribes.
 * off(event, fn) → unsubscribe.
 * emit(event, payload) → call every listener for that event.
 */
export function createEventBus() {
  const listeners = new Map();

  return {
    on(event, fn) {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event).add(fn);
      return () => listeners.get(event)?.delete(fn);
    },

    off(event, fn) {
      listeners.get(event)?.delete(fn);
    },

    emit(event, payload) {
      const set = listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        // One broken listener must never stop the others (or the render loop).
        try {
          fn(payload);
        } catch (err) {
          console.error(`[eventBus] listener for "${event}" failed:`, err);
        }
      }
    },
  };
}

/** The app-wide bus shared by all modules. */
export const bus = createEventBus();
