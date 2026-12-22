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

/** Keeps the `dark` class on <html> in step with the theme. Call once at the root. */
export function useApplyTheme(): void {
  const theme = useResolvedTheme();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
}
