/**
 * Continuous ISBN barcode scanning in the browser, with the camera. It reads barcodes with the
 * native Shape Detection API (`BarcodeDetector`: Chrome on Android and macOS, Edge, Samsung
 * Internet) when that reads EAN-13; everywhere else (Safari on every iPhone, Firefox, desktop
 * Chrome on Windows) with a ZXing WebAssembly reader, fetched from our own build the first time
 * (`zxing-detector.ts`). So `useCanScan()` only needs a camera and a secure context, in the
 * browser and in the installed app alike; without them the Scan tab keeps only the typed ISBN.
 */
import { cn } from '@lendshelf/core/lib/utils';
import {
  Camera,
  CameraOff,
  Check,
  CircleAlert,
  Flashlight,
  FlashlightOff,
  Info,
  LoaderCircle,
  Smartphone,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

export type ScanOutcome = 'added' | 'duplicate' | 'notIsbn';

/** The camera reports the same code many times a second while it's in view. */
const REPEAT_MS = 2500;
const SCAN_EVERY_MS = 250;

// White 12 px text on emerald-700 (5.5:1) and amber-700 (5.0:1) passes WCAG 1.4.3.
const FEEDBACK: Record<ScanOutcome, { text: string; icon: typeof Check; tone: string }> = {
  added: { text: 'Got it', icon: Check, tone: 'bg-emerald-700' },
  duplicate: { text: 'Already scanned', icon: Info, tone: 'bg-neutral-700' },
  notIsbn: { text: 'Not a book barcode', icon: CircleAlert, tone: 'bg-amber-700' },
};

interface DetectedBarcode {
  rawValue: string;
}
export interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorClass {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?(): Promise<readonly string[]>;
}

/** Book barcodes: ISBNs are EAN-13; the rest are read so "Not a book barcode" can be said. */
export const BOOK_FORMATS: readonly string[] = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

function nativeDetectorClass(): BarcodeDetectorClass | null {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null;
  return (window as unknown as { BarcodeDetector: BarcodeDetectorClass }).BarcodeDetector;
}

/** The formats the native reader can read here; without `getSupportedFormats`, assume all. */
async function nativeFormats(Native: BarcodeDetectorClass): Promise<readonly string[]> {
  try {
    return (await Native.getSupportedFormats?.()) ?? BOOK_FORMATS;
  } catch {
    return [];
  }
}

/**
 * A reader for book barcodes: the native one when it reads EAN-13, else the ZXing one, loaded
 * on first use (rejects if its `.wasm` can't be fetched, e.g. offline before it was cached).
 */
export async function createBookDetector(): Promise<BarcodeDetectorLike> {
  const Native = nativeDetectorClass();
  if (Native) {
    const supported = await nativeFormats(Native);
    if (supported.includes('ean_13')) {
      return new Native({ formats: BOOK_FORMATS.filter((f) => supported.includes(f)) });
    }
  }
  const { createZXingDetector } = await import('./zxing-detector');
  return createZXingDetector(BOOK_FORMATS);
}

/** True when this browser can scan barcodes: it has a camera API and a secure context. */
export function canScanBarcodes(): boolean {
  if (typeof window === 'undefined' || !window.isSecureContext) return false;
  return typeof navigator.mediaDevices?.getUserMedia === 'function';
}

/** Whether camera scanning works here (Android and iPhone, browser or installed app). */
export function useCanScan(): boolean {
  const [can] = useState(canScanBarcodes);
  return can;
}

type CameraState = 'idle' | 'starting' | 'on' | 'denied' | 'noCamera' | 'error' | 'noReader';
type Reader = 'loading' | 'ready';

/** What the camera frame says when the camera isn't showing. */
const MESSAGES: Record<Exclude<CameraState, 'on' | 'starting'>, string> = {
  idle: 'Allow camera access to scan the barcodes on your books.',
  denied:
    'Camera access is turned off for LendShelf. Turn it on in your browser’s site settings to scan barcodes.',
  noCamera: 'No camera was found on this device. Type the ISBN below instead.',
  error: 'Couldn’t start the camera. Type the ISBN below instead.',
  noReader: 'Couldn’t load the barcode reader. Check your connection, or type the ISBN below.',
};

function failedState(e: unknown): CameraState {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError') return 'noCamera';
  return 'error';
}

/** Already allowed? Then the camera can start without a click, as on the phone. */
async function cameraAllowed(): Promise<boolean> {
  try {
    const status = await navigator.permissions?.query({ name: 'camera' as PermissionName });
    return status?.state === 'granted';
  } catch {
    return false;
  }
}

export function BarcodeCamera({
  onBarcode,
  active,
}: {
  /** Called for each new barcode; returns what happened so the camera can show feedback. */
  onBarcode(data: string): ScanOutcome;
  /** The camera runs only while the Scan tab is showing. */
  active: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  /** Kept across tab switches: the ZXing reader is fetched and compiled once. */
  const detectorRef = useRef<BarcodeDetectorLike | null>(null);
  const onBarcodeRef = useRef(onBarcode);
  const lastSeen = useRef(new Map<string, number>());
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<CameraState>('idle');
  const [reader, setReader] = useState<Reader>('loading');
  const [feedback, setFeedback] = useState<ScanOutcome | null>(null);
  const [torch, setTorch] = useState<boolean | null>(null);

  useEffect(() => {
    onBarcodeRef.current = onBarcode;
  }, [onBarcode]);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const start = async () => {
    setState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // 720p is enough for a barcode and keeps the WebAssembly reader quick on older phones.
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      // iOS (and some Android browsers) stop the camera when the app goes to the background.
      track?.addEventListener('ended', () => {
        if (streamRef.current !== stream) return;
        stopTracks();
        setTorch(null);
        setState('idle');
      });
      // No torch on iPhone (Safari has no `torch` capability), so no light button there.
      const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
      setTorch(caps?.torch ? false : null);
      setState('on');
    } catch (e) {
      setState(failedState(e));
    }
  };

  // Start by itself when the camera is already allowed (or was on); stop whenever the tab is left.
  useEffect(() => {
    if (!active) {
      stopTracks();
      return;
    }
    let live = true;
    void cameraAllowed().then((ok) => {
      if (!live || streamRef.current) return;
      if (ok) void start();
      else setState((s) => (s === 'on' || s === 'starting' ? 'idle' : s));
    });
    return () => {
      live = false;
    };
  }, [active]);

  useEffect(() => () => stopTracks(), []);

  // Attach the stream, get the reader ready, and read barcodes a few times a second.
  useEffect(() => {
    if (state !== 'on' || !active) return;
    const video = videoRef.current;
    if (!video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);

    let live = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const scan = (detector: BarcodeDetectorLike) => {
      let busy = false;
      timer = setInterval(() => {
        if (busy || video.readyState < 2) return;
        busy = true;
        detector
          .detect(video)
          .then((codes) => {
            if (live) report(codes);
          })
          .catch(() => undefined)
          .finally(() => {
            busy = false;
          });
      }, SCAN_EVERY_MS);
    };
    const report = (codes: DetectedBarcode[]) => {
      const now = Date.now();
      for (const { rawValue } of codes) {
        if (!rawValue) continue;
        const seen = lastSeen.current.get(rawValue);
        if (seen && now - seen < REPEAT_MS) continue;
        lastSeen.current.set(rawValue, now);
        const outcome = onBarcodeRef.current(rawValue);
        setFeedback(outcome);
        if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
        feedbackTimer.current = setTimeout(() => setFeedback(null), 1400);
      }
    };

    if (detectorRef.current) {
      scan(detectorRef.current);
    } else {
      createBookDetector().then(
        (detector) => {
          detectorRef.current = detector;
          if (!live) return;
          setReader('ready');
          scan(detector);
        },
        () => {
          if (!live) return;
          stopTracks();
          setTorch(null);
          setState('noReader');
        }
      );
    }
    return () => {
      live = false;
      clearInterval(timer);
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    };
  }, [state, active]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || torch === null) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      setTorch(null);
    }
  };

  const turnOff = () => {
    stopTracks();
    setTorch(null);
    setState('idle');
  };

  // Left on another tab, the camera is off; it shows the start screen until it is back.
  const shown: CameraState = !active && (state === 'on' || state === 'starting') ? 'idle' : state;

  if (shown === 'starting') {
    return (
      <CameraFrame>
        <LoaderCircle aria-label="Starting the camera" className="size-6 animate-spin text-white" />
      </CameraFrame>
    );
  }

  if (shown !== 'on') {
    return (
      <CameraFrame>
        <div className="flex flex-col items-center gap-3 px-6 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-white/10">
            <Camera aria-hidden className="size-5 text-white" />
          </span>
          <p className="text-sm leading-5 text-white/80">{MESSAGES[shown]}</p>
          <Button size="sm" variant="secondary" onClick={() => void start()}>
            {shown === 'idle' ? 'Allow camera' : 'Try again'}
          </Button>
        </div>
      </CameraFrame>
    );
  }

  const fb = feedback ? FEEDBACK[feedback] : null;
  const ready = reader === 'ready';
  return (
    <CameraFrame>
      <video
        ref={videoRef}
        muted
        playsInline
        autoPlay
        aria-label="Camera"
        className="absolute inset-0 size-full object-cover"
      />
      {/* Aiming guide */}
      <span aria-hidden className="h-24 w-4/5 rounded-xl border-2 border-white/80" />
      <span className="absolute bottom-3 text-xs font-medium text-white/90">
        Line up the barcode on the back cover
      </span>
      <div className="absolute right-1 top-1 flex">
        {torch === null ? null : (
          <button
            type="button"
            onClick={() => void toggleTorch()}
            aria-label={torch ? 'Turn off the light' : 'Turn on the light'}
            className={CONTROL}
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-black/50">
              {torch ? (
                <FlashlightOff aria-hidden className="size-4" />
              ) : (
                <Flashlight aria-hidden className="size-4" />
              )}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={turnOff}
          aria-label="Turn off the camera"
          className={CONTROL}
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-black/50">
            <CameraOff aria-hidden className="size-4" />
          </span>
        </button>
      </div>
      {/* Said as well as shown: the pill is gone in 1.4 s (WCAG 4.1.3). */}
      <span role="status" className="absolute top-3">
        {ready ? null : (
          <span className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white">
            <LoaderCircle aria-hidden className="size-3.5 animate-spin" />
            Getting the scanner ready…
          </span>
        )}
        {fb ? (
          <span
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white',
              fb.tone
            )}
          >
            <fb.icon aria-hidden className="size-3.5" />
            {fb.text}
          </span>
        ) : null}
      </span>
    </CameraFrame>
  );
}

/** A 48 px target around the 40 px round button. */
const CONTROL =
  'flex size-12 items-center justify-center rounded-full text-white outline-none focus-visible:[&>span]:ring-[3px] focus-visible:[&>span]:ring-white/70';

function CameraFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex h-56 items-center justify-center overflow-hidden rounded-xl bg-neutral-900 md:h-72">
      {children}
    </div>
  );
}

/** Where the browser can't read barcodes: say so, and point to typing the ISBN. */
export function NoCameraNote() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-dashed bg-muted/40 p-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-background">
        <Smartphone aria-hidden className="size-5 text-muted-foreground" />
      </span>
      <p className="flex-1 text-sm leading-5 text-muted-foreground">
        Barcode scanning works in the LendShelf app on your phone. Here, type the ISBN printed above
        the barcode.
      </p>
    </div>
  );
}
