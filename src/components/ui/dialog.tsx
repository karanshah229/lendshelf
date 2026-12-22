import { DialogKeyboardFrame } from '@/components/ui/dialog-keyboard-frame';
import { Icon } from '@/components/ui/icon';
import { NativeOnlyAnimatedView } from '@/components/ui/native-only-animated-view';
import { ModalLayer } from '@lendshelf/core/stores/modal-layer';
import { cn } from '@lendshelf/core/lib/utils';
import * as DialogPrimitive from '@rn-primitives/dialog';
import { X } from 'lucide-react-native';
import * as React from 'react';
import { Platform, Text, View, type GestureResponderEvent, type ViewProps } from 'react-native';
import { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';

const Dialog = DialogPrimitive.Root;

const DialogTrigger = DialogPrimitive.Trigger;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const FullWindowOverlay = Platform.OS === 'ios' ? RNFullWindowOverlay : React.Fragment;

/**
 * Native only: the card's frame, a full-width row with a 16 dp gutter on each side.
 *
 * Without it the card sat in an unsized animated view and came out edge to edge on Android
 * (square corners, padding and the × off screen): its only width rule left on native was
 * `w-full`, a percentage of a parent whose width depended on the card itself, because
 * `max-w-[calc(100%-2rem)]` compiles to nothing on native (NativeWind can't mix % and rem in
 * calc()). A definite width here gives `w-full` something to resolve against, and the gutter is
 * plain dp, so it doesn't scale with NativeWind's 14 px rem.
 */
const NATIVE_CARD_FRAME = { width: '100%', paddingHorizontal: 16, alignItems: 'center' } as const;

function DialogOverlay({
  className,
  children,
  onPress,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Overlay>, 'asChild'> & {
  children?: React.ReactNode;
}) {
  const { onOpenChange } = DialogPrimitive.useRootContext();

  function onOverlayPress(event: GestureResponderEvent) {
    onPress?.(event);
    if (event.target === event.currentTarget && !event.isDefaultPrevented()) {
      onOpenChange(false);
    }
  }

  return (
    <FullWindowOverlay>
      <DialogPrimitive.Overlay
        className={cn(
          'absolute bottom-0 left-0 right-0 top-0 flex items-center justify-center bg-black/50',
          Platform.select({
            web: 'fixed cursor-default p-2 animate-in fade-in-0 [&>*]:cursor-auto',
          }),
          className
        )}
        {...props}
        onPress={Platform.select({ web: onOverlayPress, native: onPress })}
        asChild={Platform.OS !== 'web'}
      >
        <NativeOnlyAnimatedView
          entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          as="Pressable"
        >
          <DialogKeyboardFrame>
            <NativeOnlyAnimatedView
              entering={FadeIn.delay(50).reduceMotion(ReduceMotion.System)}
              exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
              style={NATIVE_CARD_FRAME}
            >
              <>{children}</>
            </NativeOnlyAnimatedView>
          </DialogKeyboardFrame>
        </NativeOnlyAnimatedView>
      </DialogPrimitive.Overlay>
    </FullWindowOverlay>
  );
}
function DialogContent({
  className,
  portalHost,
  children,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  portalHost?: string;
}) {
  return (
    <DialogPortal hostName={portalHost}>
      <DialogOverlay>
        <DialogPrimitive.Content
          className={cn(
            'z-50 mx-auto flex w-full flex-col gap-4 rounded-lg border border-border bg-background p-6 shadow-lg shadow-black/5 sm:max-w-lg',
            Platform.select({
              // calc() with mixed units only works on web; native gets its gutter from
              // NATIVE_CARD_FRAME and a plain cap for tablets.
              web: 'max-w-[calc(100%-2rem)] duration-200 animate-in fade-in-0 zoom-in-95',
              native: 'max-w-lg',
            }),
            className
          )}
          {...props}
        >
          <ModalLayer />
          <>{children}</>
          <DialogPrimitive.Close
            className={cn(
              // A real 48 dp box, not hitSlop: touches outside the parent's bounds never arrive on
              // Android, and Accessibility Scanner measures the view itself.
              'absolute right-0 top-0 size-12 items-center justify-center rounded-full opacity-70 active:opacity-100',
              Platform.select({
                web: 'ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 data-[state=open]:bg-accent',
              })
            )}
            accessibilityLabel="Close"
          >
            <Icon
              as={X}
              className={cn('size-4 shrink-0 text-accent-foreground web:pointer-events-none')}
            />
            <Text className="sr-only">Close</Text>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogOverlay>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: ViewProps) {
  return (
    <View className={cn('flex flex-col gap-2 text-center sm:text-left', className)} {...props} />
  );
}

function DialogFooter({ className, ...props }: ViewProps) {
  return (
    <View
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn('text-lg font-semibold leading-none text-foreground', className)}
      {...props}
    />
  );
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn('text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
