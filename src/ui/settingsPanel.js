/**
 * settingsPanel.js
 * The slide-in settings panel (gear icon or S key): swipe and pinch
 * sensitivity, laser colour, hand skeleton on/off, replay tutorial.
 * Every change is saved immediately through settings.js.
 */
import { ACTIONS, runAction } from '../core/actions.js';
import { LASER_COLORS, SENSITIVITY_LABELS, getSettings, updateSettings } from '../core/settings.js';

/**
 * @param {object} options
 * @param {() => void} options.onReplayTutorial  "Replay tutorial" clicked
 */
export function createSettingsPanel({ onReplayTutorial }) {
  const panel = document.getElementById('settings');
  const openButton = document.getElementById('btn-settings');
  const closeButton = document.getElementById('settings-close');
  const swipe = document.getElementById('set-swipe');
  const swipeValue = document.getElementById('set-swipe-value');
  const pinch = document.getElementById('set-pinch');
  const pinchValue = document.getElementById('set-pinch-value');
  const laserBox = document.getElementById('set-laser');
  const skeleton = document.getElementById('set-skeleton');
  const tutorialButton = document.getElementById('set-tutorial');

  // Build the laser colour swatches once.
  for (const color of LASER_COLORS) {
    const label = document.createElement('label');
    label.className = 'swatch';
    label.title = color.name;
    label.style.setProperty('--swatch', color.value);
    label.innerHTML = `<input type="radio" name="laser-color" value="${color.value}" aria-label="${color.name}"><span></span>`;
    laserBox.append(label);
  }

  /** Show the saved values in the controls. */
  function render() {
    const s = getSettings();
    swipe.value = String(s.swipeSensitivity);
    swipeValue.textContent = SENSITIVITY_LABELS[s.swipeSensitivity - 1];
    pinch.value = String(s.pinchSensitivity);
    pinchValue.textContent = SENSITIVITY_LABELS[s.pinchSensitivity - 1];
    skeleton.checked = s.showSkeleton;
    for (const input of laserBox.querySelectorAll('input')) input.checked = input.value === s.laserColor;
  }

  // Controls → settings (saved and applied right away).
  swipe.addEventListener('input', () => {
    updateSettings({ swipeSensitivity: Number(swipe.value) });
    render();
  });
  pinch.addEventListener('input', () => {
    updateSettings({ pinchSensitivity: Number(pinch.value) });
    render();
  });
  skeleton.addEventListener('change', () => updateSettings({ showSkeleton: skeleton.checked }));
  laserBox.addEventListener('change', (event) => updateSettings({ laserColor: event.target.value }));
  tutorialButton.addEventListener('click', () => {
    close();
    onReplayTutorial();
  });

  // Open / close through actions.js (so the S key does the same).
  openButton.addEventListener('click', () => runAction(ACTIONS.TOGGLE_SETTINGS, { source: 'ui' }));
  closeButton.addEventListener('click', () => close());

  function isOpen() {
    return !panel.hidden;
  }

  function open() {
    render();
    panel.hidden = false;
    openButton.setAttribute('aria-expanded', 'true');
    swipe.focus({ preventScroll: true });
  }

  function close() {
    if (panel.hidden) return false;
    panel.hidden = true;
    openButton.setAttribute('aria-expanded', 'false');
    openButton.focus({ preventScroll: true });
    return true;
  }

  return {
    isOpen,
    open,
    close,
    /** Open if closed, close if open. Returns 'open' or 'closed'. */
    toggle() {
      if (isOpen()) close();
      else open();
      return isOpen() ? 'open' : 'closed';
    },
  };
}
