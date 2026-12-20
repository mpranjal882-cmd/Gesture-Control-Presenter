/**
 * fullscreen.js
 * Small wrapper around the Fullscreen API, including the older
 * "webkit"-prefixed version that Safari uses.
 */

let lastExitTime = 0;

/** True if the page is currently fullscreen. */
export function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

/** True if this browser can go fullscreen at all (e.g. not iPhone Safari). */
export function isFullscreenSupported() {
  const el = document.documentElement;
  return Boolean(el.requestFullscreen || el.webkitRequestFullscreen);
}

/**
 * Make the whole page fullscreen. We use the root element (not just the
 * slide) so the camera preview, HUD and toasts stay visible.
 */
export async function enterFullscreen(element = document.documentElement) {
  const request = element.requestFullscreen || element.webkitRequestFullscreen;
  if (!request) return false;
  try {
    await request.call(element);
    return true;
  } catch (err) {
    console.warn('[fullscreen] request refused:', err);
    return false;
  }
}

/** Leave fullscreen if we are in it. */
export async function exitFullscreen() {
  if (!isFullscreen()) return false;
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  try {
    await exit.call(document);
    return true;
  } catch {
    return false;
  }
}

/** Switch fullscreen on or off. Resolves to the new fullscreen state. */
export async function toggleFullscreen() {
  if (isFullscreen()) await exitFullscreen();
  else await enterFullscreen();
  return isFullscreen();
}

/** Call `fn(isFullscreen)` whenever fullscreen turns on or off. */
export function onFullscreenChange(fn) {
  const handler = () => fn(isFullscreen());
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
}

/**
 * Milliseconds since fullscreen was last left. Browsers use Esc to leave
 * fullscreen themselves; this lets the Esc key handler ignore that same press.
 */
export function msSinceFullscreenExit() {
  return performance.now() - lastExitTime;
}

onFullscreenChange((active) => {
  if (!active) lastExitTime = performance.now();
});
