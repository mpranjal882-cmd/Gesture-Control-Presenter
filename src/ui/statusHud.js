/**
 * statusHud.js
 * Small on-screen status display:
 *  - slide counter ("3 / 12")
 *  - gesture control ON / OFF
 *  - "Hand detected" / "No hand"
 *  - tracking FPS
 *  - a big "⏸ Paused" badge while gesture control is off
 *  - the zoom level while zoomed in
 * It only reacts to state changes, so it never touches the DOM every frame.
 */
import { getState, watchState } from '../core/state.js';

export function createStatusHud() {
  const counter = document.getElementById('slide-counter');
  const gestures = document.getElementById('hud-gestures');
  const hand = document.getElementById('hud-hand');
  const fps = document.getElementById('hud-fps');

  /** Refresh the "current / total" slide counter. */
  function renderCounter(state) {
    counter.textContent = state.slideCount > 0 ? `${state.slideIndex + 1} / ${state.slideCount}` : '';
  }

  const pausedBadge = document.getElementById('paused-badge');

  /** Refresh the gesture-control ON/OFF pill and the big "Paused" badge. */
  function renderGestures(state) {
    gestures.textContent = state.paused ? 'Gestures OFF' : 'Gestures ON';
    gestures.classList.toggle('is-off', state.paused);
    pausedBadge.hidden = !state.paused;
  }

  /** Refresh hand + FPS pills (hidden until the camera is ready). */
  function renderTracking(state) {
    const ready = state.cameraStatus === 'ready';
    hand.hidden = !ready;
    fps.hidden = !ready;
    hand.textContent = state.handDetected ? 'Hand detected' : 'No hand';
    hand.classList.toggle('is-off', !state.handDetected);
    fps.textContent = `${state.fps} FPS`;
    fps.classList.toggle('is-warn', ready && state.fps > 0 && state.fps < 20);
  }

  const zoomPill = document.getElementById('hud-zoom');

  /** Show the zoom level while zoomed in. */
  function renderZoom(state) {
    zoomPill.hidden = state.zoom <= 1;
    zoomPill.textContent = `🔍 ${state.zoom.toFixed(1)}×`;
  }

  watchState(['zoom'], renderZoom);
  watchState(['slideIndex', 'slideCount'], renderCounter);
  watchState(['paused'], renderGestures);
  watchState(['cameraStatus', 'handDetected', 'fps'], renderTracking);
  renderCounter(getState());
  renderGestures(getState());
  renderTracking(getState());
}
