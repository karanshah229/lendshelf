import type { LucideIcon } from 'lucide-react';
import { LoaderCircle } from 'lucide-react';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button, type ButtonProps } from '@/components/ui/button';

/** A button that asks first (AlertDialog), for actions that can't be undone. */
export function ConfirmButton({
  label,
  icon: Icon,
  variant = 'outline',
  size,
  className,
  busy,
  disabled,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Not now',
  destructive,
  onConfirm,
}: {
  label: string;
  icon?: LucideIcon;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  className?: string;
  busy?: boolean;
  disabled?: boolean;
  title: string;
  description?: string | null;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm(): void;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant={variant} size={size} className={className} disabled={busy || disabled}>
          {busy ? (
            <LoaderCircle aria-hidden className="animate-spin" />
          ) : Icon ? (
            <Icon aria-hidden />
          ) : null}
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription>{description}</AlertDialogDescription> : null}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction destructive={destructive} onClick={onConfirm}>
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
