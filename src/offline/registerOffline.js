/**
 * registerOffline.js
 * Registers the service worker that keeps a copy of the whole app (model
 * included) on this computer, so AirSlide also opens with no internet.
 * Only in production builds: in `npm run dev` caching would hide your edits.
 */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err) => console.warn('[offline] service worker not registered:', err));
  };
  // Wait for the page to finish loading so caching never slows the first paint.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
