/**
 * trackingLoop.js
 * The heartbeat of gesture control: on every animation frame, if the camera
 * produced a NEW picture, run hand detection on it and pass the hands on.
 * Unchanged frames are skipped, so we never waste time detecting twice.
 */
import { createFpsCounter } from '../utils/fpsCounter.js';

/**
 * @param {object} options
 * @param {HTMLVideoElement} options.video
 * @param {{ detect: Function }} options.tracker   from handTracker.js
 * @param {(frame: { hands, timestamp, fps }) => void} options.onFrame
 */
export function createTrackingLoop({ video, tracker, onFrame }) {
  const fpsCounter = createFpsCounter();
  let rafId = 0;
  let lastVideoTime = -1;

  /** One animation frame: detect only if the video shows a new picture. */
  function step(now) {
    rafId = requestAnimationFrame(step);
    if (video.readyState < 2) return; // no picture yet
    if (video.currentTime === lastVideoTime) return; // same picture as last time
    lastVideoTime = video.currentTime;

    const hands = tracker.detect(video, now);
    fpsCounter.tick(now);
    onFrame({ hands, timestamp: now, fps: fpsCounter.fps() });
  }

  return {
    start() {
      if (rafId) return;
      lastVideoTime = -1;
      fpsCounter.reset();
      rafId = requestAnimationFrame(step);
    },
    stop() {
      cancelAnimationFrame(rafId);
      rafId = 0;
    },
    isRunning: () => rafId !== 0,
  };
}
