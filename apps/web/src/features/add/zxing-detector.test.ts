import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { ZXING_WASM_VERSION } from 'barcode-detector/ponyfill';

import { locateZXingFile } from './zxing-detector';

interface PackageJson {
  name?: string;
  version?: string;
}

describe('zxing-detector', () => {
  it('serves the .wasm from our own build, not a CDN', () => {
    const url = locateZXingFile('zxing_reader.wasm', 'https://fastly.jsdelivr.net/npm/x/');
    expect(url).not.toContain('jsdelivr');
    expect(url).toContain('zxing_reader');
    expect(url.endsWith('.wasm')).toBe(true);
  });

  it('leaves other files where Emscripten expects them', () => {
    expect(locateZXingFile('other.data', '/base/')).toBe('/base/other.data');
  });

  it('bundles the zxing-wasm that barcode-detector was built for', () => {
    const require = createRequire(import.meta.url);
    // Its `exports` hide package.json: walk up from the entry point to the package's own.
    const read = (dir: string) =>
      existsSync(join(dir, 'package.json'))
        ? (JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')) as PackageJson)
        : null;
    let dir = dirname(require.resolve('zxing-wasm'));
    while (read(dir)?.name !== 'zxing-wasm') dir = dirname(dir);
    expect(read(dir)?.version).toBe(ZXING_WASM_VERSION);
  });
});
