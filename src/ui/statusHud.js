/**
 * statusHud.js
 * Small on-screen status display: slide counter ("3 / 12") and whether
 * gesture control is ON or OFF. Updates itself from state changes.
 */
import { getState, watchState } from '../core/state.js';

export function createStatusHud() {
  const counter = document.getElementById('slide-counter');
  const gestures = document.getElementById('hud-gestures');

  /** Refresh the "current / total" slide counter. */
  function renderCounter(state) {
    counter.textContent = state.slideCount > 0 ? `${state.slideIndex + 1} / ${state.slideCount}` : '';
  }

  /** Refresh the gesture-control ON/OFF pill. */
  function renderGestures(state) {
    gestures.textContent = state.paused ? 'Gestures OFF' : 'Gestures ON';
    gestures.classList.toggle('is-off', state.paused);
  }

  watchState(['slideIndex', 'slideCount'], renderCounter);
  watchState(['paused'], renderGestures);
  renderCounter(getState());
  renderGestures(getState());
}
