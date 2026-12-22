import { MessageCircle } from 'lucide-react';
import type { ComponentProps } from 'react';

import { cn } from '@lendshelf/core/lib/utils';

import { Button } from '@/components/ui/button';

/**
 * The WhatsApp-green button used for every hand-off. WhatsApp's darker green keeps white text
 * at 4.9:1; the outline version only colours the icon.
 */
export function WhatsAppButton({
  label,
  variant = 'primary',
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'variant' | 'children'> & {
  label: string;
  variant?: 'primary' | 'outline';
}) {
  if (variant === 'outline') {
    return (
      <Button variant="outline" className={className} {...props}>
        <MessageCircle className="text-[#128C7E] dark:text-[#25D366]" aria-hidden />
        {label}
      </Button>
    );
  }
  return (
    <Button className={cn('bg-[#008069] text-white hover:bg-[#006e5a]', className)} {...props}>
      <MessageCircle aria-hidden />
      {label}
    </Button>
  );
}

/** A spinner inside a busy button; the button's own text says what is happening. */
export function ButtonSpinner() {
  return (
    <span
      aria-hidden
      className="inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
    />
  );
}
