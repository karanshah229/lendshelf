import { Toaster as Sonner } from 'sonner';

import { useResolvedTheme } from '@/lib/theme';

export function Toaster() {
  const theme = useResolvedTheme();
  return (
    <Sonner
      theme={theme}
      position="top-center"
      closeButton
      duration={3500}
      toastOptions={{
        classNames: {
          toast: 'bg-popover text-popover-foreground border-border',
          description: 'text-muted-foreground',
        },
      }}
    />
  );
}
