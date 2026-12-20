/**
 * presenterView.js
 * The full-screen presentation area: the stage, the slide viewport and the
 * canvases stacked inside it, plus the toolbar buttons.
 */
import { ACTIONS, runAction } from '../core/actions.js';
import { isFullscreenSupported, onFullscreenChange } from './fullscreen.js';

export function createPresenterView() {
  const root = document.getElementById('presenter');
  const elements = {
    root,
    stage: document.getElementById('stage'),
    viewport: document.getElementById('slide-viewport'),
    slideCanvases: [
      document.getElementById('slide-canvas-a'),
      document.getElementById('slide-canvas-b'),
    ],
    content: document.getElementById('slide-content'),
    drawCanvas: document.getElementById('draw-canvas'),
    laserCanvas: document.getElementById('laser-canvas'),
  };

  const fullscreenButton = document.getElementById('btn-fullscreen');
  const closeButton = document.getElementById('btn-close');

  // Toolbar buttons go through actions.js like every other input.
  fullscreenButton.addEventListener('click', () => runAction(ACTIONS.TOGGLE_FULLSCREEN, { source: 'ui' }));
  closeButton.addEventListener('click', () => runAction(ACTIONS.EXIT, { source: 'ui', payload: { force: true } }));

  // Hide the fullscreen button where the browser cannot do it (iPhone).
  fullscreenButton.hidden = !isFullscreenSupported();
  onFullscreenChange((active) => {
    root.classList.toggle('is-fullscreen', active);
    fullscreenButton.setAttribute('aria-pressed', String(active));
    fullscreenButton.title = active ? 'Exit fullscreen (F)' : 'Fullscreen (F)';
  });

  // Hide the mouse cursor after 2.5 s without movement (cleaner for the audience).
  let cursorTimer = 0;
  root.addEventListener('pointermove', () => {
    root.classList.remove('hide-cursor');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => root.classList.add('hide-cursor'), 2500);
  });

  return {
    elements,
    show() {
      root.hidden = false;
      document.body.classList.add('is-presenting');
    },
    hide() {
      root.hidden = true;
      document.body.classList.remove('is-presenting');
    },
  };
}
