/**
 * startScreen.js
 * The first screen: drag-and-drop or choose a PDF, or start the demo.
 * It only collects the user's choice and hands it to main.js.
 */
import { isPdfFile } from '../slides/pdfLoader.js';

/**
 * @param {object} callbacks
 * @param {(file: File) => void} callbacks.onPdf   a PDF was chosen
 * @param {() => void}           callbacks.onDemo  "Use Demo Slides" clicked
 */
export function initStartScreen({ onPdf, onDemo }) {
  const root = document.getElementById('start-screen');
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const demoButton = document.getElementById('demo-button');
  const status = document.getElementById('start-status');
  let busy = false;

  /** Validate and pass on the first file of a drop or file-picker choice. */
  function handleFiles(files) {
    if (busy) return;
    const file = files?.[0];
    if (!file) return;
    if (!isPdfFile(file)) {
      showError('That file is not a PDF. Please choose a .pdf file.');
      return;
    }
    onPdf(file);
  }

  // Clicking the drop zone opens the file picker (it is a <label>).
  fileInput.addEventListener('change', () => {
    handleFiles(fileInput.files);
    fileInput.value = ''; // lets the same file be chosen again later
  });

  // Keyboard users: Enter / Space on the drop zone opens the picker.
  dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      fileInput.click();
    }
  });

  // Drag-and-drop highlighting and handling.
  for (const type of ['dragenter', 'dragover']) {
    dropZone.addEventListener(type, (event) => {
      event.preventDefault();
      dropZone.classList.add('is-dragging');
    });
  }
  for (const type of ['dragleave', 'dragend', 'drop']) {
    dropZone.addEventListener(type, () => dropZone.classList.remove('is-dragging'));
  }
  dropZone.addEventListener('drop', (event) => {
    event.preventDefault();
    handleFiles(event.dataTransfer?.files);
  });

  // Dropping a file anywhere else must not make the browser open it.
  window.addEventListener('dragover', (event) => event.preventDefault());
  window.addEventListener('drop', (event) => event.preventDefault());

  demoButton.addEventListener('click', () => {
    if (!busy) onDemo();
  });

  // Phones and tablets: explain that a laptop webcam works best.
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
  document.getElementById('mobile-note').hidden = !isMobile;

  /** Show a red error message under the buttons. */
  function showError(message) {
    status.textContent = message;
    status.classList.add('is-error');
  }

  /** Disable the controls and show a progress message (or clear it). */
  function setBusy(isBusy, message = '') {
    busy = isBusy;
    root.classList.toggle('is-busy', isBusy);
    demoButton.disabled = isBusy;
    status.classList.remove('is-error');
    status.textContent = message;
  }

  return {
    showError,
    setBusy,
    show: () => {
      root.hidden = false;
    },
    hide: () => {
      root.hidden = true;
    },
  };
}
