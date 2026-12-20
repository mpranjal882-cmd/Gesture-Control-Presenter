import { defineConfig } from 'vite';

/**
 * Vite configuration for AirSlide.
 * - es2022 target: pdf.js uses top-level await and modern class features.
 * - MediaPipe is excluded from dependency pre-bundling; it ships its own
 *   optimised bundle and loads its WASM from /public/mediapipe/wasm.
 */
export default defineConfig({
  build: {
    target: 'es2022',
    // pdf.js is a large library; this only silences the size warning.
    chunkSizeWarningLimit: 2000,
  },
  optimizeDeps: {
    exclude: ['@mediapipe/tasks-vision'],
  },
  server: {
    port: 5173,
  },
});
