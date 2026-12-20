/**
 * holdRing.js
 * A circular ring that fills up over 1 second while the presenter holds an
 * open palm (clear) or a fist (pause / resume), so a hold never feels like
 * "nothing is happening".
 */
import { CONFIG } from '../core/config.js';

const LABELS = {
  PALM: { icon: '🖐️', text: 'Hold to clear' },
  PALM_ZOOMED: { icon: '🖐️', text: 'Hold to reset zoom' },
  FIST: { icon: '✊', text: 'Hold to pause / resume' },
};

/**
 * @param {{ on: Function }} engine  the gesture engine
 * @param {() => boolean} [isZoomed] true while the slide is zoomed in
 *        (the open-palm hold then resets zoom instead of clearing)
 */
export function createHoldRing(engine, isZoomed = () => false) {
  const root = document.getElementById('hold-ring');
  const arc = root.querySelector('.hold-ring__arc');
  const icon = root.querySelector('.hold-ring__icon');
  const label = root.querySelector('.hold-ring__label');
  const circumference = 2 * Math.PI * Number(arc.getAttribute('r'));
  arc.style.strokeDasharray = String(circumference);

  let gesture = null; // gesture the ring is showing, or null when hidden
  let done = false; // this hold already completed (ignore further frames)
  let hideTimer = 0;

  /** Set how full the ring is (0–1). */
  function setProgress(progress) {
    arc.style.strokeDashoffset = String(circumference * (1 - progress));
  }

  function hide() {
    root.classList.remove('is-visible', 'is-complete');
    gesture = null;
  }

  // Every frame while holding: show (after a short delay) and fill the ring.
  engine.on('HOLD_PROGRESS', ({ gesture: name, progress }) => {
    if (done) return; // already completed: stay hidden until the hand changes
    if (gesture === null && progress < CONFIG.holdRing.showAfter) return;
    clearTimeout(hideTimer);
    if (gesture !== name) {
      gesture = name;
      const info = LABELS[name === 'PALM' && isZoomed() ? 'PALM_ZOOMED' : name];
      icon.textContent = info.icon;
      label.textContent = info.text;
      root.classList.remove('is-complete');
      root.classList.add('is-visible');
    }
    setProgress(progress);
    if (progress >= 1) {
      // Completed: flash briefly, then hide even if the hand is still held.
      done = true;
      root.classList.add('is-complete');
      hideTimer = setTimeout(hide, 450);
    }
  });

  // The hand changed pose: hide an unfinished ring right away.
  engine.on('HOLD_END', () => {
    done = false;
    if (gesture === null || root.classList.contains('is-complete')) return;
    clearTimeout(hideTimer);
    hide();
  });

  return { hide };
}
