import { parseIsbn } from '../domain/isbn';
import { h } from './dom';
import { icon } from './icons';

export interface ScannerOptions {
  onScan: (isbn: string) => void;
}

type ScanProblem = 'denied' | 'unavailable';

const PROBLEM_TEXT: Record<ScanProblem, string> = {
  denied: 'Kein Kamerazugriff. Erlaube den Zugriff in den Browser- bzw. Geräteeinstellungen, um Barcodes zu scannen.',
  unavailable: 'Die Kamera ist nicht verfügbar. Gib die ISBN stattdessen in die Suche ein.',
};

/** Opens a full-screen camera dialog that reports the first valid ISBN barcode it detects. */
export function openScanner({ onScan }: ScannerOptions): void {
  const video = h('video', { class: 'scanner-video', playsinline: true, 'aria-hidden': true });
  video.muted = true;

  const status = h('p', { class: 'scanner-hint', role: 'status' }, 'Kamera wird gestartet …');
  const dialog = h(
    'dialog',
    { class: 'scanner', 'aria-label': 'ISBN scannen' },
    video,
    h('div', { class: 'scanner-frame', 'aria-hidden': true }),
    status,
    h(
      'button',
      { class: 'icon-button scanner-close', type: 'button', 'aria-label': 'Abbrechen', onclick: () => dialog.close() },
      icon('close'),
    ),
  );

  let stopCamera: (() => void) | undefined;
  let isClosed = false;

  dialog.addEventListener('close', () => {
    isClosed = true;
    stopCamera?.();
    dialog.remove();
  });

  document.body.append(dialog);
  dialog.showModal();

  void startCamera(video, (isbn) => {
    if (isClosed) return;
    navigator.vibrate?.(50);
    dialog.close();
    onScan(isbn);
  }).then(
    (stop) => {
      // The user may have closed the dialog while the camera was still starting.
      if (isClosed) stop();
      else {
        stopCamera = stop;
        status.textContent = 'Halte den Barcode auf der Buchrückseite in den Rahmen.';
      }
    },
    (problem: ScanProblem) => {
      status.textContent = PROBLEM_TEXT[problem];
    },
  );
}

async function startCamera(video: HTMLVideoElement, onIsbn: (isbn: string) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw 'unavailable' satisfies ScanProblem;

  // Loaded lazily so the scanner library does not slow down the initial page load.
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);

  const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]]]);
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100 });

  try {
    const controls = await reader.decodeFromConstraints(
      { video: { facingMode: { ideal: 'environment' } }, audio: false },
      video,
      (result) => {
        // Decoding errors (no barcode in frame) are reported continuously and are expected.
        const isbn = result ? parseIsbn(result.getText()) : null;
        if (isbn) onIsbn(isbn);
      },
    );
    return () => controls.stop();
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    throw (name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable') satisfies ScanProblem;
  }
}
