// @vitest-environment node
import { existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { manifest, PRECACHE_IGNORES } from './pwa-manifest';

const publicFile = (src: string) => fileURLToPath(new URL(`../public${src}`, import.meta.url));

describe('web app manifest', () => {
  it('has the three shortcuts, each with a short name and a 96 px icon on disk', () => {
    expect(manifest.shortcuts?.map((s) => [s.name, s.url])).toEqual([
      ['Add a book', '/add?mode=scan&source=shortcut'],
      ['Loans', '/loans'],
      ['Search', '/search'],
    ]);
    for (const s of manifest.shortcuts ?? []) {
      expect(s.short_name?.length).toBeLessThan(12);
      expect(s.icons?.[0]?.sizes).toBe('96x96');
      expect(existsSync(publicFile(s.icons?.[0]?.src ?? ''))).toBe(true);
    }
  });

  it('is a GET share target on /add with title, text and url', () => {
    expect(manifest.share_target).toEqual({
      action: '/add',
      method: 'GET',
      params: { title: 'title', text: 'text', url: 'url' },
    });
  });

  it('has labelled narrow screenshots, small enough and on disk, kept out of the precache', () => {
    const shots = manifest.screenshots ?? [];
    expect(shots.map((s) => s.label)).toEqual([
      'Scan your shelf',
      'Find any book',
      'See who has what',
    ]);
    for (const s of shots) {
      expect(s.form_factor).toBe('narrow');
      expect(s.src.startsWith('/screenshots/')).toBe(true);
      const file = publicFile(s.src);
      expect(statSync(file).size).toBeLessThan(400 * 1024);
      // Chrome wants each side at most 2.3 times the other.
      const [w, h] = (s.sizes ?? '').split('x').map(Number);
      expect(Math.max(w ?? 0, h ?? 0) / Math.min(w ?? 1, h ?? 1)).toBeLessThanOrEqual(2.3);
    }
    expect(PRECACHE_IGNORES).toContain('screenshots/**');
  });
});
