/**
 * settings.js
 * The presenter's preferences: load them from localStorage, save them, and
 * apply them to CONFIG (the gesture detectors read CONFIG live, so changes
 * take effect on the very next camera frame).
 *
 * localStorage can fail (private mode, blocked storage) — every access is
 * wrapped in try/catch and the app simply falls back to the defaults.
 */
import { CONFIG } from './config.js';
import { bus } from './eventBus.js';

const STORAGE_KEY = 'airslide.settings';

/** Sensitivity 1 (low) … 5 (high) → swipe distance needed (× frame width). */
const SWIPE_DISTANCE = [0.35, 0.3, 0.25, 0.2, 0.16];
/** Sensitivity 1 … 5 → pinch "on" distance (× hand size). Higher = easier. */
const PINCH_ON = [0.17, 0.21, 0.25, 0.3, 0.35];
const PINCH_HYSTERESIS = 0.13; // "off" distance = "on" + this

export const LASER_COLORS = [
  { name: 'Red', value: '#FF3030' },
  { name: 'Green', value: '#2ED573' },
  { name: 'Cyan', value: '#22D3EE' },
  { name: 'Purple', value: '#A29BFE' },
  { name: 'Yellow', value: '#FFC312' },
];

export const SENSITIVITY_LABELS = ['Very low', 'Low', 'Medium', 'High', 'Very high'];

const DEFAULTS = Object.freeze({
  swipeSensitivity: 3,
  pinchSensitivity: 3,
  laserColor: LASER_COLORS[0].value,
  showSkeleton: true,
  tutorialDone: false,
});

let settings = { ...DEFAULTS };

/** Keep a number inside 1–5 (protects against edited / old storage). */
const level = (value, fallback) => (Number.isInteger(value) && value >= 1 && value <= 5 ? value : fallback);

/** Read saved settings (ignoring anything broken). */
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    settings = {
      swipeSensitivity: level(saved.swipeSensitivity, DEFAULTS.swipeSensitivity),
      pinchSensitivity: level(saved.pinchSensitivity, DEFAULTS.pinchSensitivity),
      laserColor: LASER_COLORS.some((c) => c.value === saved.laserColor) ? saved.laserColor : DEFAULTS.laserColor,
      showSkeleton: typeof saved.showSkeleton === 'boolean' ? saved.showSkeleton : DEFAULTS.showSkeleton,
      tutorialDone: saved.tutorialDone === true,
    };
  } catch {
    settings = { ...DEFAULTS };
  }
}

/** Write settings to localStorage (silently skipped if storage is blocked). */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // storage unavailable: settings last until the page is closed
  }
}

/** Copy the settings into CONFIG so the gesture engine uses them. */
function applyToConfig() {
  const g = CONFIG.gestures;
  g.swipe.minDistance = SWIPE_DISTANCE[settings.swipeSensitivity - 1];
  g.pinch.onDistance = PINCH_ON[settings.pinchSensitivity - 1];
  g.pinch.offDistance = g.pinch.onDistance + PINCH_HYSTERESIS;
  CONFIG.laser.color = settings.laserColor;
}

/** Current settings (treat as read-only; use updateSettings to change). */
export function getSettings() {
  return settings;
}

/** Change some settings, save, apply and announce "settings:change". */
export function updateSettings(patch) {
  settings = { ...settings, ...patch };
  save();
  applyToConfig();
  bus.emit('settings:change', settings);
}

/** Load + apply once at start-up. */
export function initSettings() {
  load();
  applyToConfig();
  return settings;
}
