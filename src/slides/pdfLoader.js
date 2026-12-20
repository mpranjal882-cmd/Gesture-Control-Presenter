/**
 * pdfLoader.js
 * Opens a PDF chosen by the user with pdf.js and turns it into a
 * "slide source" — the same small interface the demo slides use:
 *
 *   { name, count, getPageSize(i), render(i, canvas), destroy() }
 *
 * The file is read straight from memory; it is never uploaded anywhere.
 */
import * as pdfjsLib from 'pdfjs-dist';
// `?url` makes Vite bundle the worker as a local file and give us its URL.
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { CONFIG } from '../core/config.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

/** True if the file looks like a PDF (by MIME type or extension). */
export function isPdfFile(file) {
  return Boolean(file) && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
}

/**
 * Load a PDF File object and return a slide source.
 * Throws an Error with a friendly, human-readable message on failure.
 */
export async function loadPdf(file) {
  if (!isPdfFile(file)) {
    throw new Error('That file is not a PDF. Please choose a .pdf file.');
  }

  const data = new Uint8Array(await file.arrayBuffer());
  const dir = CONFIG.assets.pdfjsDir;

  let doc;
  try {
    doc = await pdfjsLib.getDocument({
      data,
      // All helper files come from /public/pdfjs, copied on `npm install`.
      cMapUrl: `${dir}cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${dir}standard_fonts/`,
      wasmUrl: `${dir}wasm/`,
      iccUrl: `${dir}iccs/`,
    }).promise;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error('This PDF is password-protected. Remove the password and try again.');
    }
    console.error('[pdfLoader]', err);
    throw new Error('Could not open this PDF. The file may be damaged.');
  }

  if (doc.numPages < 1) {
    await doc.destroy();
    throw new Error('This PDF has no pages.');
  }

  // getPage() is async and fairly costly, so remember each page once loaded.
  const pages = new Map();
  const getPage = (index) => {
    if (!pages.has(index)) pages.set(index, doc.getPage(index + 1));
    return pages.get(index);
  };

  return {
    name: file.name,
    count: doc.numPages,

    /** Natural size of page `index` in PDF units (used for aspect ratio). */
    async getPageSize(index) {
      const page = await getPage(index);
      const { width, height } = page.getViewport({ scale: 1 });
      return { width, height };
    },

    /** Draw page `index` so it exactly fills `canvas` (already sized). */
    async render(index, canvas) {
      const page = await getPage(index);
      const base = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: canvas.width / base.width });
      await page.render({ canvas, viewport }).promise;
    },

    /** Free pdf.js memory when the presentation is closed. */
    destroy() {
      doc.destroy();
    },
  };
}
