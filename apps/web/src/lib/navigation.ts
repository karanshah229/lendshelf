import { pathToUrl, type AppPath } from '@lendshelf/core/platform';

type Navigate = (to: string, opts?: { replace?: boolean }) => unknown;

let navigate: Navigate | null = null;

/** Called once by the router, so code outside React (the core) can change pages. */
export function setNavigator(fn: Navigate): void {
  navigate = fn;
}

export function navigateTo(path: AppPath, _how: 'push' | 'navigate' = 'push'): void {
  const url = pathToUrl(path);
  if (navigate) void navigate(url);
  else window.location.assign(url);
}
