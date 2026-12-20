/**
 * handTips.js
 * If no hand has been seen for 10 seconds while presenting, show friendly
 * lighting / position tips. The tips disappear as soon as a hand is seen.
 * They never appear while gestures are paused (the presenter chose to talk
 * without gestures) and at most once every 2 minutes, so a presenter who
 * simply lowers their hands to talk is not nagged.
 */
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';
import { getState } from '../core/state.js';

const NOTICE_ID = 'hand-tips';

export const HAND_TIPS = [
  '💡 Face a light. A bright window behind you makes your hand a dark shape.',
  '↔️ Keep your hand 0.5–1.5 m from the camera, fully inside the picture.',
  '✋ Show your palm to the camera with your fingers spread.',
  '📷 Check the small camera preview in the corner (press H to show it).',
];

/** @param {{ notice: ReturnType<import('./notice.js').createNotice> }} deps */
export function createHandTips({ notice }) {
  const { afterMs, repeatAfterMs } = CONFIG.handTips;
  let lastSeen = performance.now(); // last moment the hand was visible (or the countdown restarted)
  let lastShown = -Infinity;
  let timer = null;

  /** True when a missing hand means something (camera on, gestures on). */
  function isWatching() {
    const s = getState();
    return s.screen === 'presenter' && s.cameraStatus === 'ready' && !s.paused;
  }

  /** (Re)arm the timer for the moment the tips would be due. */
  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!isWatching() || getState().handDetected) return;
    const due = Math.max(lastSeen + afterMs, lastShown + repeatAfterMs);
    timer = setTimeout(showIfStillMissing, Math.max(0, due - performance.now()));
  }

  function showIfStillMissing() {
    timer = null;
    if (!isWatching() || getState().handDetected) return;
    lastShown = performance.now();
    notice.show({
      id: NOTICE_ID,
      icon: '🖐️',
      title: "Can't see your hand",
      text: HAND_TIPS,
      sticky: true, // stays until the hand is seen (or ✕)
    });
  }

  bus.on('state:change', ({ state, changed }) => {
    const relevant = ['handDetected', 'cameraStatus', 'paused', 'screen'];
    if (!changed.some((key) => relevant.includes(key))) return;

    if (state.handDetected) {
      notice.hide(NOTICE_ID);
    } else if (
      changed.includes('handDetected') || // hand just left
      (changed.includes('cameraStatus') && state.cameraStatus === 'ready') || // tracking just started
      (changed.includes('paused') && !state.paused) // gestures just resumed
    ) {
      lastSeen = performance.now(); // the 10 s countdown starts now
    }
    if (!isWatching()) notice.hide(NOTICE_ID);
    schedule();
  });
}
