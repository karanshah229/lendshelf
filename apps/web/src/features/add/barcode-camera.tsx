/**
 * Continuous ISBN barcode scanning in the browser, with the camera and the Shape Detection API
 * (`BarcodeDetector`: Chrome on Android and macOS, Edge, Samsung Internet). Where it is missing
 * (Firefox, Safari, most desktop Chrome on Windows), `useCanScan()` is false and the Scan tab
 * keeps only the typed ISBN, as the Expo web build does.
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
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorClass {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?(): Promise<string[]>;
}

const BOOK_FORMATS = ['ean_13', 'ean_8', 'upc_a'];

function detectorClass(): BarcodeDetectorClass | null {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null;
  return (window as unknown as { BarcodeDetector: BarcodeDetectorClass }).BarcodeDetector;
}

/** True when this browser can read book barcodes from a camera. */
export async function canScanBarcodes(): Promise<boolean> {
  const Detector = detectorClass();
  if (!Detector || !navigator.mediaDevices?.getUserMedia) return false;
  try {
    const formats = (await Detector.getSupportedFormats?.()) ?? BOOK_FORMATS;
    return formats.includes('ean_13');
  } catch {
    return false;
  }
}

/** `null` while checking, then whether camera scanning works here. */
export function useCanScan(): boolean | null {
  const [can, setCan] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    void canScanBarcodes().then((ok) => {
      if (live) setCan(ok);
    });
    return () => {
      live = false;
    };
  }, []);
  return can;
}

type CameraState = 'idle' | 'starting' | 'on' | 'denied' | 'error';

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
  const onBarcodeRef = useRef(onBarcode);
  const lastSeen = useRef(new Map<string, number>());
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<CameraState>('idle');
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
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
      setTorch(caps?.torch ? false : null);
      setState('on');
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      setState(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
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

  // Attach the stream and read barcodes a few times a second.
  useEffect(() => {
    if (state !== 'on' || !active) return;
    const video = videoRef.current;
    const Detector = detectorClass();
    if (!video || !streamRef.current || !Detector) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
    const detector = new Detector({ formats: BOOK_FORMATS });
    let busy = false;
    const timer = setInterval(() => {
      if (busy || video.readyState < 2) return;
      busy = true;
      detector
        .detect(video)
        .then((codes) => {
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
        })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
        });
    }, SCAN_EVERY_MS);
    return () => {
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

  if (shown !== 'on') {
    return (
      <CameraFrame>
        {shown === 'starting' ? (
          <LoaderCircle
            aria-label="Starting the camera"
            className="size-6 animate-spin text-white"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 px-6 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-white/10">
              <Camera aria-hidden className="size-5 text-white" />
            </span>
            <p className="text-sm leading-5 text-white/80">
              {shown === 'denied'
                ? 'Camera access is turned off for LendShelf. Turn it on in your browser’s site settings to scan barcodes.'
                : shown === 'error'
                  ? 'Couldn’t start the camera. Type the ISBN below instead.'
                  : 'Allow camera access to scan the barcodes on your books.'}
            </p>
            <Button size="sm" variant="secondary" onClick={() => void start()}>
              {shown === 'idle' ? 'Allow camera' : 'Try again'}
            </Button>
          </div>
        )}
      </CameraFrame>
    );
  }

  const fb = feedback ? FEEDBACK[feedback] : null;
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
      <div className="absolute right-2 top-2 flex gap-1">
        {torch !== null ? (
          <button
            type="button"
            onClick={() => void toggleTorch()}
            aria-label={torch ? 'Turn off the light' : 'Turn on the light'}
            className="flex size-10 items-center justify-center rounded-full bg-black/50 text-white outline-none focus-visible:ring-[3px] focus-visible:ring-white/70"
          >
            {torch ? (
              <FlashlightOff aria-hidden className="size-4" />
            ) : (
              <Flashlight aria-hidden className="size-4" />
            )}
          </button>
        ) : null}
        <button
          type="button"
          onClick={turnOff}
          aria-label="Turn off the camera"
          className="flex size-10 items-center justify-center rounded-full bg-black/50 text-white outline-none focus-visible:ring-[3px] focus-visible:ring-white/70"
        >
          <CameraOff aria-hidden className="size-4" />
        </button>
      </div>
      {/* Said as well as shown: the pill is gone in 1.4 s (WCAG 4.1.3). */}
      <span aria-live="polite" className="absolute top-3">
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
