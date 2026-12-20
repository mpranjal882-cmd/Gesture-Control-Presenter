import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig } from 'vite';

/**
 * Vite configuration for AirSlide.
 * - es2022 target: pdf.js uses top-level await and modern class features.
 * - MediaPipe is excluded from dependency pre-bundling; it ships its own
 *   optimised bundle and loads its WASM from /public/mediapipe/wasm.
 * - offlineServiceWorker() writes dist/sw.js (offline support).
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
  plugins: [offlineServiceWorker()],
});

/** Every file below `dir`, as paths relative to it with forward slashes. */
function listFiles(dir, root = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full, root) : [relative(root, full).split(sep).join('/')];
  });
}

/**
 * After the build, turn src/offline/service-worker.js into dist/sw.js with
 * the list of all built files to precache. The build id is a hash of every
 * file, so the browser picks up a new service worker exactly when
 * something changed.
 */
function offlineServiceWorker() {
  let outDir;
  let root;
  return {
    name: 'airslide-offline-sw',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = resolve(root, config.build.outDir);
    },
    closeBundle() {
      const files = listFiles(outDir)
        .filter((file) => file !== 'sw.js' && !file.endsWith('.map'))
        .sort();
      const template = readFileSync(resolve(root, 'src/offline/service-worker.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
      const buildId = hash.digest('hex').slice(0, 12);

      const sw = template
        .replace("'__BUILD_ID__'", JSON.stringify(buildId))
        .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(['./', ...files], null, 2)};`);
      writeFileSync(join(outDir, 'sw.js'), sw);
      console.log(`  offline: sw.js precaches ${files.length} files (build ${buildId})`);
    },
  };
}
