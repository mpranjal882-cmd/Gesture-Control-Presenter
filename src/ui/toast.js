/**
 * toast.js
 * A short animated message in the middle of the screen after every action
 * ("➡️ Next", "🧹 Cleared", "⏸ Paused"…). It confirms that a gesture or key
 * really worked, then fades out by itself.
 */
import { ACTIONS } from '../core/actions.js';
import { CONFIG } from '../core/config.js';
import { bus } from '../core/eventBus.js';

/**
 * Turn an "action" event into toast text. `result` is what the action
 * handler returned (e.g. 'paused' or 'resumed'). Return null for no toast.
 */
function messageFor({ name, result }) {
  switch (name) {
    case ACTIONS.NEXT_SLIDE:
      return '➡️ Next';
    case ACTIONS.PREV_SLIDE:
      return '⬅️ Previous';
    case ACTIONS.CLEAR_DRAWINGS:
      return '🧹 Cleared';
    case ACTIONS.TOGGLE_PAUSE:
      return result === 'paused' ? '⏸ Paused' : '▶️ Resumed';
    case ACTIONS.TOGGLE_PREVIEW:
      return result === 'hidden' ? '📷 Preview hidden' : '📷 Preview shown';
    case ACTIONS.TOGGLE_DEBUG:
      return result === 'on' ? '🛠 Debug on' : '🛠 Debug off';
    case ACTIONS.RESET_ZOOM:
      return '🔍 Zoom reset';
    case ACTIONS.SWITCH_CAMERA:
      return `📷 ${String(result).replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '')}`; // drop USB ids
    case ACTIONS.SET_PEN_COLOR:
      return typeof result === 'string' ? `🖊 ${result} pen` : null;
    default:
      return null; // fullscreen / exit are obvious on their own
  }
}

export function createToast() {
  const el = document.getElementById('toast');
  const { visibleMs, fadeMs } = CONFIG.toast;
  const popMs = 140;
  const total = popMs + visibleMs + fadeMs;
  let animation = null;

  /** Show `text`, restarting the animation if a toast is already visible. */
  function show(text) {
    el.textContent = text;
    animation?.cancel();
    animation = el.animate(
      [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.85)', offset: 0 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: popMs / total },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: (popMs + visibleMs) / total },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.96)', offset: 1 },
      ],
      { duration: total, easing: 'ease-out', fill: 'forwards' },
    );
  }

  bus.on('action', (event) => {
    const text = messageFor(event);
    if (text) show(text);
  });

  return { show };
}
