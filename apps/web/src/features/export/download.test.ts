import { downloadExportFile } from './download';

const file = {
  fileName: 'lendshelf-books-2026-12-22.csv',
  mimeType: 'text/csv',
  uti: 'public.comma-separated-values-text',
  content: 'Title\r\nDune\r\n',
};

/** jsdom's Blob has no `text()`; FileReader reads it. */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe('downloadExportFile', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:export');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('clicks a temporary download link for a Blob of the file', async () => {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement
    ) {
      clicked.push(this);
    });

    downloadExportFile(file);

    expect(clicked).toHaveLength(1);
    const a = clicked[0]!;
    expect(a.download).toBe(file.fileName);
    expect(a.getAttribute('href')).toBe('blob:export');
    expect(a.isConnected).toBe(false);

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0]![0] as Blob;
    expect(blob.type).toBe('text/csv;charset=utf-8');
    expect(await readBlob(blob)).toBe(file.content);
  });

  it('frees the Blob URL once the download has started', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadExportFile(file);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:export');
  });
});
