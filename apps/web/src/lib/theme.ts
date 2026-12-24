import { useThemeStore } from '@lendshelf/core/stores/theme';
import { useEffect, useSyncExternalStore } from 'react';

const query = () => window.matchMedia('(prefers-color-scheme: dark)');

function useSystemDark(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const q = query();
      q.addEventListener('change', cb);
      return () => q.removeEventListener('change', cb);
    },
    () => query().matches,
    () => false
  );
}

/** 'light' or 'dark', from the saved preference (Me › Appearance) or the system. */
export function useResolvedTheme(): 'light' | 'dark' {
  const preference = useThemeStore((s) => s.preference);
  const systemDark = useSystemDark();
  if (preference === 'system') return systemDark ? 'dark' : 'light';
  return preference;
}

/** The page background (`--background` in index.css), for the browser and status bar. */
export const THEME_COLORS = { light: '#ffffff', dark: '#0a0a0a' } as const;

/**
 * Points both `theme-color` metas (light and dark system themes) at the app's theme, so the
 * Android status bar and task switcher match a theme picked under Me › Appearance.
 */
export function applyThemeColor(theme: 'light' | 'dark'): void {
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', THEME_COLORS[theme]);
  });
}

/** Keeps the `dark` class on <html> and the theme colour in step. Call once at the root. */
export function useApplyTheme(): void {
  const theme = useResolvedTheme();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    applyThemeColor(theme);
  }, [theme]);
}
