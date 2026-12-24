/**
 * The barcode reader for browsers without a native `BarcodeDetector` that reads EAN-13 (Safari on
 * every iPhone, Firefox, desktop Chrome on Windows): the `barcode-detector` ponyfill, built on
 * ZXing-C++ compiled to WebAssembly. Loaded with `import()` on first use, so it stays out of the
 * main bundle.
 *
 * The `.wasm` is served from our own build output (a hashed Vite asset the service worker
 * precaches), never from the package's default CDN: scanning works offline in the installed app.
 * `zxing-wasm` is pinned to the version `barcode-detector` depends on (a test checks it).
 */
import {
  BarcodeDetector,
  prepareZXingModule,
  purgeZXingModule,
  type BarcodeFormat,
} from 'barcode-detector/ponyfill';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

/** Where Emscripten looks for `zxing_reader.wasm`: our copy, not jsDelivr. */
export function locateZXingFile(path: string, prefix: string): string {
  return path.endsWith('.wasm') ? wasmUrl : prefix + path;
}

/**
 * A ready-to-use reader for `formats`. Resolves once the `.wasm` has been fetched and compiled,
 * so the camera can say "Getting the scanner ready" until then.
 */
export async function createZXingDetector(formats: readonly string[]): Promise<BarcodeDetector> {
  try {
    await prepareZXingModule({
      overrides: { locateFile: locateZXingFile },
      fireImmediately: true,
    });
  } catch (e) {
    // The failed load is cached; forget it so "Try again" fetches the .wasm again.
    purgeZXingModule();
    throw e;
  }
  return new BarcodeDetector({ formats: formats as BarcodeFormat[] });
}
