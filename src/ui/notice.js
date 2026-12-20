/**
 * notice.js
 * A small banner at the top of the presenter for things the presenter
 * should know but that must not block the slides: "camera quality lowered",
 * "can't see your hand – tips". It hides by itself after a few seconds
 * (unless `sticky`), or when the ✕ is clicked. A short notice shown on top
 * of a sticky one (e.g. tips) brings the sticky one back when it goes.
 */
import { CONFIG } from '../core/config.js';

export function createNotice() {
  const el = document.getElementById('notice');
  const iconEl = el.querySelector('.notice__icon');
  const titleEl = el.querySelector('.notice__title');
  const bodyEl = el.querySelector('.notice__body');
  const closeButton = el.querySelector('.notice__close');
  let current = null; // the notice on screen
  let underneath = null; // a sticky notice covered by a short one
  let hideTimer = null;

  /**
   * Show a notice, replacing any notice already visible.
   * @param {object} notice
   * @param {string} notice.id         name, so hide(id) only hides this one
   * @param {string} notice.icon       an emoji
   * @param {string} notice.title
   * @param {string|string[]} notice.text  one sentence, or a list of tips
   * @param {boolean} [notice.sticky]  stay until hide() / ✕ instead of timing out
   */
  function show(notice) {
    const { id, icon, title, text, sticky = false } = notice;
    if (current?.sticky && !sticky && current.id !== id) underneath = current;
    if (sticky) underneath = null;
    current = notice;
    iconEl.textContent = icon;
    titleEl.textContent = title;
    bodyEl.replaceChildren(
      ...(Array.isArray(text)
        ? [listOf(text)]
        : [Object.assign(document.createElement('p'), { textContent: text })]),
    );
    el.hidden = false;
    clearTimeout(hideTimer);
    if (!sticky) hideTimer = setTimeout(() => hide(id), CONFIG.notice.visibleMs);
  }

  /**
   * Hide the notice called `id` (or whatever is showing, without `id`).
   * If a sticky notice was covered, it comes back.
   */
  function hide(id) {
    if (id && underneath?.id === id) underneath = null; // no longer wanted
    if (id && id !== current?.id) return;
    clearTimeout(hideTimer);
    current = null;
    el.hidden = true;
    if (underneath) {
      const previous = underneath;
      underneath = null;
      show(previous);
    }
  }

  closeButton.addEventListener('click', () => hide());

  return { show, hide, isShowing: (id) => !el.hidden && (!id || id === current?.id) };
}

/** Build a <ul> from a list of strings. */
function listOf(lines) {
  const ul = document.createElement('ul');
  for (const line of lines) {
    ul.append(Object.assign(document.createElement('li'), { textContent: line }));
  }
  return ul;
}
