import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LibraryWelcome } from './library-welcome';

const canScan = vi.hoisted(() => ({ value: true }));
vi.mock('@/features/add/barcode-camera', () => ({ useCanScan: () => canScan.value }));
vi.mock('@lendshelf/core/hooks/use-links', () => ({ useLinks: () => ({ links: [] }) }));

function setPointer(coarse: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({ matches: coarse && query === '(pointer: coarse)' }))
  );
}

function renderWelcome() {
  render(
    <MemoryRouter>
      <LibraryWelcome />
    </MemoryRouter>
  );
}

describe('LibraryWelcome', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    canScan.value = true;
  });

  it('leads with scanning on a phone that can scan', () => {
    setPointer(true);
    renderWelcome();
    const links = screen.getAllByRole('link').map((l) => l.getAttribute('href'));
    expect(links).toEqual(['/add?mode=scan', '/add?mode=search', '/add?mode=manual']);
    expect(screen.getByRole('link', { name: 'Scan barcodes' })).toBeInTheDocument();
  });

  it('leads with search on a computer', () => {
    setPointer(false);
    renderWelcome();
    expect(screen.queryByRole('link', { name: 'Scan barcodes' })).toBeNull();
    expect(screen.getAllByRole('link')[0]).toHaveAttribute('href', '/add?mode=search');
  });

  it('leaves scanning out where the browser has no camera access', () => {
    setPointer(true);
    canScan.value = false;
    renderWelcome();
    expect(screen.queryByRole('link', { name: 'Scan barcodes' })).toBeNull();
  });
});
