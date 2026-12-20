/**
 * copy-mediapipe-wasm.js
 *
 * Runs automatically after `npm install` (the "postinstall" script).
 * Copies the runtime files the app needs from node_modules into /public,
 * so the browser loads them from our own server instead of a CDN.
 * This is what makes AirSlide work fully offline.
 *
 * Copied:
 *  - MediaPipe vision WASM runtime  → public/mediapipe/wasm/
 *  - pdf.js character maps, fonts,
 *    image decoders and colour data → public/pdfjs/
 */
import { cpSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nodeModules = join(root, 'node_modules');
const publicDir = join(root, 'public');

// Each entry: [source inside node_modules, destination inside public]
const COPY_LIST = [
  // Only the default (non-module) vision runtime is needed by handTracker.js.
  ['@mediapipe/tasks-vision/wasm/vision_wasm_internal.js', 'mediapipe/wasm/vision_wasm_internal.js'],
  ['@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm', 'mediapipe/wasm/vision_wasm_internal.wasm'],
  // pdf.js helpers so every kind of PDF renders without the internet.
  ['pdfjs-dist/cmaps', 'pdfjs/cmaps'],
  ['pdfjs-dist/standard_fonts', 'pdfjs/standard_fonts'],
  ['pdfjs-dist/wasm', 'pdfjs/wasm'],
  ['pdfjs-dist/iccs', 'pdfjs/iccs'],
];

/** Copy one file or folder, creating parent folders as needed. */
function copyEntry(from, to) {
  const source = join(nodeModules, from);
  const target = join(publicDir, to);
  if (!existsSync(source)) {
    console.warn(`[copy-assets] Missing ${from} — is the package installed?`);
    return false;
  }
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, { recursive: true });
  return true;
}

let copied = 0;
for (const [from, to] of COPY_LIST) {
  if (copyEntry(from, to)) copied += 1;
}
console.log(`[copy-assets] Copied ${copied}/${COPY_LIST.length} offline runtime assets into /public.`);

// The hand model is committed to the repo; warn loudly if it is missing.
const modelPath = join(publicDir, 'models', 'hand_landmarker.task');
if (!existsSync(modelPath) || statSync(modelPath).size < 1_000_000) {
  console.warn(
    '[copy-assets] public/models/hand_landmarker.task is missing. Download it from:\n' +
      '  https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task',
  );
}
