import { render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  BarcodeCamera,
  BOOK_FORMATS,
  createBookDetector,
  useCanScan,
  type BarcodeDetectorLike,
} from './barcode-camera';
import { createZXingDetector } from './zxing-detector';

vi.mock('./zxing-detector', () => ({ createZXingDetector: vi.fn() }));

const zxing = vi.mocked(createZXingDetector);

function setNativeDetector(formats: string[] | null) {
  if (formats === null) {
    Reflect.deleteProperty(window, 'BarcodeDetector');
    return null;
  }
  const Native = vi.fn(function (this: { options: unknown }, options: unknown) {
    this.options = options;
  }) as unknown as { new (o: unknown): { options: unknown }; getSupportedFormats(): unknown };
  Native.getSupportedFormats = vi.fn().mockResolvedValue(formats);
  Object.defineProperty(window, 'BarcodeDetector', { value: Native, configurable: true });
  return Native;
}

function setCamera(caps: Record<string, unknown> = {}) {
  const track = {
    stop: vi.fn(),
    getCapabilities: () => caps,
    addEventListener: vi.fn(),
    applyConstraints: vi.fn().mockResolvedValue(undefined),
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const getUserMedia = vi.fn().mockResolvedValue(stream);
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia },
    configurable: true,
  });
  return { getUserMedia, track };
}

function setSecure(secure: boolean) {
  Object.defineProperty(window, 'isSecureContext', { value: secure, configurable: true });
}

const fakeDetector = (codes: string[] = []): BarcodeDetectorLike => ({
  detect: vi.fn().mockResolvedValue(codes.map((rawValue) => ({ rawValue }))),
});

beforeAll(() => {
  // jsdom has no media playback.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', {
    get: () => 4,
    configurable: true,
  });
});

beforeEach(() => {
  zxing.mockReset();
  setNativeDetector(null);
  setSecure(true);
});

afterAll(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices');
  Reflect.deleteProperty(window, 'isSecureContext');
});

describe('createBookDetector', () => {
  it('uses the native BarcodeDetector when it reads EAN-13', async () => {
    const Native = setNativeDetector(['qr_code', 'ean_13', 'upc_a']);
    const detector = (await createBookDetector()) as unknown as { options: unknown };
    expect(detector).toBeInstanceOf(Native as unknown as typeof Function);
    expect(detector.options).toEqual({ formats: ['ean_13', 'upc_a'] });
    expect(zxing).not.toHaveBeenCalled();
  });

  it('loads the ZXing reader when there is no BarcodeDetector (Safari on iPhone)', async () => {
    const ponyfill = fakeDetector();
    zxing.mockResolvedValue(ponyfill as never);
    await expect(createBookDetector()).resolves.toBe(ponyfill);
    expect(zxing).toHaveBeenCalledWith(BOOK_FORMATS);
  });

  it('loads the ZXing reader when the native one cannot read EAN-13 (Chrome on Windows)', async () => {
    setNativeDetector([]);
    const ponyfill = fakeDetector();
    zxing.mockResolvedValue(ponyfill as never);
    await expect(createBookDetector()).resolves.toBe(ponyfill);
  });
});

describe('useCanScan', () => {
  it('is true without BarcodeDetector when there is a camera API', () => {
    setCamera();
    expect(renderHook(() => useCanScan()).result.current).toBe(true);
  });

  it('is false without a camera API', () => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
    expect(renderHook(() => useCanScan()).result.current).toBe(false);
  });

  it('is false outside a secure context', () => {
    setCamera();
    setSecure(false);
    expect(renderHook(() => useCanScan()).result.current).toBe(false);
  });
});

describe('BarcodeCamera', () => {
  it('hides the light button when the camera has no torch (iPhone)', async () => {
    setCamera({});
    zxing.mockResolvedValue(fakeDetector() as never);
    const user = userEvent.setup();
    render(<BarcodeCamera active onBarcode={() => 'added'} />);
    await user.click(screen.getByRole('button', { name: 'Allow camera' }));
    expect(await screen.findByRole('button', { name: 'Turn off the camera' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on the light' })).not.toBeInTheDocument();
  });

  it('shows the light button when the camera has a torch', async () => {
    setCamera({ torch: true });
    zxing.mockResolvedValue(fakeDetector() as never);
    const user = userEvent.setup();
    render(<BarcodeCamera active onBarcode={() => 'added'} />);
    await user.click(screen.getByRole('button', { name: 'Allow camera' }));
    expect(await screen.findByRole('button', { name: 'Turn on the light' })).toBeInTheDocument();
  });

  it('says the scanner is getting ready, then reads barcodes with the ZXing reader', async () => {
    setCamera();
    const reader: { resolve?: (d: BarcodeDetectorLike) => void } = {};
    zxing.mockReturnValue(
      new Promise<BarcodeDetectorLike>((resolve) => {
        reader.resolve = resolve;
      }) as never
    );
    const onBarcode = vi.fn().mockReturnValue('added');
    const user = userEvent.setup();
    render(<BarcodeCamera active onBarcode={onBarcode} />);
    await user.click(screen.getByRole('button', { name: 'Allow camera' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Getting the scanner ready');

    reader.resolve?.(fakeDetector(['9780141439518']));
    await waitFor(() => expect(onBarcode).toHaveBeenCalledWith('9780141439518'));
    expect(screen.getByRole('status')).toHaveTextContent('Got it');
    expect(screen.getByRole('status')).not.toHaveTextContent('Getting the scanner ready');
  });

  it('turns the camera off and says so when the reader cannot load', async () => {
    const { track } = setCamera();
    zxing.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    render(<BarcodeCamera active onBarcode={() => 'added'} />);
    await user.click(screen.getByRole('button', { name: 'Allow camera' }));
    expect(await screen.findByText(/Couldn’t load the barcode reader/)).toBeInTheDocument();
    expect(track.stop).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('says when the device has no camera', async () => {
    const { getUserMedia } = setCamera();
    getUserMedia.mockRejectedValue(new DOMException('none', 'NotFoundError'));
    const user = userEvent.setup();
    render(<BarcodeCamera active onBarcode={() => 'added'} />);
    await user.click(screen.getByRole('button', { name: 'Allow camera' }));
    expect(await screen.findByText(/No camera was found/)).toBeInTheDocument();
  });
});
