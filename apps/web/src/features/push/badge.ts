type BadgeNavigator = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/** The installed app's icon badge (Badging API), where the browser has it. */
export function setAppBadge(count: number, nav: BadgeNavigator = navigator): void {
  const done = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
  // Rejects when the app isn't installed or badges are off; nothing to do then.
  done?.catch(() => undefined);
}
