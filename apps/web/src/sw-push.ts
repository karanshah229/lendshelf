/**
 * What the service worker shows for a web push, pure (tested on its own). The backend sends
 * FCM data-only messages: `{ data: { title, body, type, loanId, ... } }` (functions/src/lib/push.ts).
 */
import { routeForNotification } from '@lendshelf/core/lib/notification-routes';
import { pathToUrl } from '@lendshelf/core/platform';

export const NOTIFICATION_ICON = '/pwa-192x192.png';
export const NOTIFICATION_BADGE = '/notification-badge.png';
const FALLBACK_HREF = '/loans';

export interface PushNotification {
  title: string;
  options: NotificationOptions & { data: { href: string } };
  /** The Needs-you count for the icon badge, when the message carries one. */
  badge: number | null;
}

/** The string fields of the push data. FCM nests them in `data`; a flat object works too. */
export function pushData(payload: unknown): Record<string, string> {
  if (!payload || typeof payload !== 'object') return {};
  const nested = (payload as { data?: unknown }).data;
  const source = nested && typeof nested === 'object' ? nested : payload;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(source)) if (typeof v === 'string') out[k] = v;
  return out;
}

function badgeCount(value: string | undefined): number | null {
  if (value === undefined || value.trim() === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function notificationFor(payload: unknown): PushNotification {
  const data = pushData(payload);
  const route = routeForNotification(data);
  const href = route ? pathToUrl(route) : FALLBACK_HREF;
  return {
    title: data.title || 'LendShelf',
    options: {
      body: data.body ?? '',
      icon: NOTIFICATION_ICON,
      badge: NOTIFICATION_BADGE,
      // One notification per loan (or page): a newer one replaces it.
      tag: data.loanId || href,
      data: { href },
    },
    badge: badgeCount(data.badge),
  };
}

/** The page to open for a clicked notification, as a same-origin URL. */
export function hrefFromNotification(data: unknown, origin: string): string {
  const href = (data as { href?: unknown } | null)?.href;
  const path = typeof href === 'string' && href.startsWith('/') ? href : FALLBACK_HREF;
  return new URL(path, origin).href;
}
