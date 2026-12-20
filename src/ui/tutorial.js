/**
 * tutorial.js
 * Interactive first-time tutorial in 4 steps:
 *   1. Show your hand   2. Swipe right   3. Point   4. Pinch to draw
 * A step only completes when the presenter really performs the gesture
 * (we listen to the gesture engine). It can be skipped at any time, runs
 * automatically only once, and can be replayed from Settings.
 */
import { getSettings, updateSettings } from '../core/settings.js';
import { getState, watchState } from '../core/state.js';

const STEPS = [
  {
    id: 'hand',
    icon: '✋',
    title: 'Show your hand',
    text: 'Raise one hand in front of the camera, about an arm’s length away.',
  },
  {
    id: 'swipe',
    icon: '👋',
    title: 'Swipe right',
    text: 'Move your open hand quickly to YOUR right. The slide goes forward.',
  },
  {
    id: 'point',
    icon: '☝️',
    title: 'Point',
    text: 'Raise only your index finger. A red laser dot follows it — hold it for a moment.',
  },
  {
    id: 'pinch',
    icon: '🤏',
    title: 'Pinch to draw',
    text: 'Touch your thumb and index finger together and move to draw. Open to stop.',
  },
];

const HAND_HOLD_MS = 600; // hand must stay visible this long
const POINT_FRAMES = 20; // ~0.7 s of pointing
const PINCH_FRAMES = 12; // a short line
const NEXT_STEP_DELAY_MS = 900; // time to enjoy the ✓ before the next step

/**
 * @param {object} deps
 * @param {{ on: Function }} deps.engine   the gesture engine
 * @param {(text: string) => void} deps.showToast
 */
export function createTutorial({ engine, showToast }) {
  const root = document.getElementById('tutorial');
  const dots = root.querySelector('.tutorial__dots');
  const icon = document.getElementById('tutorial-icon');
  const stepLabel = document.getElementById('tutorial-step');
  const title = document.getElementById('tutorial-title');
  const text = document.getElementById('tutorial-text');
  const skipButton = document.getElementById('tutorial-skip');

  dots.innerHTML = STEPS.map(() => '<span></span>').join('');

  let running = false;
  let wanted = false; // start as soon as the camera is ready
  let stepIndex = 0;
  let completing = false; // showing the ✓ between steps
  let counter = 0; // frames counted for the current step
  let handTimer = 0;
  let nextTimer = 0;

  /** Show step `index` on the card. */
  function renderStep() {
    const step = STEPS[stepIndex];
    root.classList.remove('is-done');
    icon.textContent = step.icon;
    stepLabel.textContent = `Step ${stepIndex + 1} of ${STEPS.length}`;
    title.textContent = step.title;
    text.textContent = step.text;
    [...dots.children].forEach((dot, i) => {
      dot.classList.toggle('is-active', i === stepIndex);
      dot.classList.toggle('is-complete', i < stepIndex);
    });
    counter = 0;
    completing = false;
    if (step.id === 'hand' && getState().handDetected) armHandTimer();
  }

  /** The current step was performed: show ✓, then go on. */
  function completeStep() {
    if (!running || completing) return;
    completing = true;
    clearTimeout(handTimer);
    root.classList.add('is-done');
    icon.textContent = '✅';
    text.textContent = 'Nice!';
    nextTimer = setTimeout(() => {
      stepIndex += 1;
      if (stepIndex >= STEPS.length) finish(true);
      else renderStep();
    }, NEXT_STEP_DELAY_MS);
  }

  /** Is the presenter currently on step `id`? */
  const on = (id) => running && !completing && STEPS[stepIndex].id === id;

  function armHandTimer() {
    clearTimeout(handTimer);
    handTimer = setTimeout(() => {
      if (on('hand') && getState().handDetected) completeStep();
    }, HAND_HOLD_MS);
  }

  // ---- Listen for the real gestures ----------------------------------------
  watchState(['handDetected'], (state) => {
    if (!on('hand')) return;
    if (state.handDetected) armHandTimer();
    else clearTimeout(handTimer);
  });
  engine.on('SWIPE_RIGHT', () => on('swipe') && completeStep());
  engine.on('POINT_MOVE', () => {
    if (on('point') && ++counter >= POINT_FRAMES) completeStep();
  });
  engine.on('PINCH_MOVE', () => {
    if (on('pinch')) counter += 1;
  });
  engine.on('PINCH_END', () => {
    if (on('pinch') && counter >= PINCH_FRAMES) completeStep();
    else if (on('pinch')) counter = 0; // too short: try again
  });

  // Start once the camera and model are ready (not on top of an error).
  watchState(['cameraStatus'], (state) => {
    if (state.cameraStatus === 'ready' && wanted && !running) begin();
    if (state.cameraStatus !== 'ready' && running) hideCard(); // camera lost
  });

  skipButton.addEventListener('click', () => finish(false));

  // ---- Start / stop -------------------------------------------------------
  function begin() {
    running = true;
    stepIndex = 0;
    root.hidden = false;
    renderStep();
  }

  function hideCard() {
    running = false;
    clearTimeout(handTimer);
    clearTimeout(nextTimer);
    root.hidden = true;
  }

  /** End the tutorial. `completed` = all steps done (vs skipped). */
  function finish(completed) {
    wanted = false;
    hideCard();
    updateSettings({ tutorialDone: true });
    if (completed) showToast('🎉 You’re ready to present!');
  }

  return {
    /** Start now (or as soon as the camera is ready). */
    start() {
      wanted = true;
      if (getState().cameraStatus === 'ready') begin();
    },
    /** Start only if it has never been completed or skipped. */
    startIfFirstTime() {
      if (!getSettings().tutorialDone) this.start();
    },
    /** Hide without marking as done (presentation closed mid-tutorial). */
    stop() {
      wanted = false;
      hideCard();
    },
    isRunning: () => running,
  };
}
