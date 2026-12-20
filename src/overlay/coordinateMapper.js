/**
 * coordinateMapper.js
 * Converts a position from the camera picture into a position on the slide.
 *
 *  1. Mirror: the camera sees you like another person would, so your right
 *     is its left. We flip x so moving your hand right moves the dot right.
 *  2. Active zone: only the central 80% of the camera picture is used and
 *     stretched over the whole slide, so reaching the slide's edges does not
 *     require pushing your hand out of the camera's view.
 *
 * Output is normalised to the slide: x and y from 0 (left/top) to 1.
 */
import { CONFIG } from '../core/config.js';

const clamp01 = (value) => Math.min(1, Math.max(0, value));

/**
 * Map a camera point ({x, y}, 0–1, NOT mirrored) to the slide (0–1).
 * Points outside the active zone stick to the nearest slide edge.
 */
export function cameraToSlide(point) {
  const zone = CONFIG.overlay.activeZone;
  const margin = (1 - zone) / 2;
  const mirroredX = 1 - point.x;
  return {
    x: clamp01((mirroredX - margin) / zone),
    y: clamp01((point.y - margin) / zone),
  };
}
