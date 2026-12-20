/**
 * slideNavigator.js
 * Knows which slide is current and how many there are. It never draws —
 * it only updates the state and emits "slide:change" so the renderer,
 * drawing layer and HUD can react.
 */
import { bus } from '../core/eventBus.js';
import { setState } from '../core/state.js';

export function createSlideNavigator() {
  let index = 0;
  let count = 0;

  /** Tell everyone the slide changed. direction: +1 next, -1 prev, 0 jump. */
  function announce(previous, direction) {
    setState({ slideIndex: index, slideCount: count });
    bus.emit('slide:change', { index, previous, direction, count });
  }

  /** Start a new deck with `total` slides, on the first slide. */
  function reset(total) {
    count = total;
    index = 0;
    announce(-1, 0);
  }

  /**
   * Go to slide `target` (clamped to the deck).
   * Returns false if nothing changed (e.g. already on the last slide).
   */
  function goTo(target) {
    if (count === 0) return false;
    const clamped = Math.max(0, Math.min(count - 1, target));
    if (clamped === index) return false;
    const previous = index;
    index = clamped;
    announce(previous, Math.sign(index - previous));
    return true;
  }

  return {
    reset,
    goTo,
    next: () => goTo(index + 1),
    prev: () => goTo(index - 1),
    getIndex: () => index,
    getCount: () => count,
  };
}
