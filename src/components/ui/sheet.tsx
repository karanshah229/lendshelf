import { DialogContent } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { NativeOnlyAnimatedView } from '@/components/ui/native-only-animated-view';
import { ModalLayer } from '@lendshelf/core/stores/modal-layer';
import { cn } from '@lendshelf/core/lib/utils';
import * as DialogPrimitive from '@rn-primitives/dialog';
import { X } from 'lucide-react-native';
import * as React from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { FadeIn, FadeOut, ReduceMotion, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay as RNFullWindowOverlay } from 'react-native-screens';

/**
 * Bottom sheet built on the same `@rn-primitives/dialog` as `Dialog`: open it with `<Dialog>`
 * (or `Sheet`) and give it a `DialogTitle` for its accessible name.
 *
 * Anchored to the bottom at full width, rounded top corners, a grab handle, safe-area padding
 * under the content and keyboard-aware, so a text field and the button under it stay above the
 * keyboard. Closes with the ×, a tap on the backdrop, Android Back and Escape on web.
 *
 * On a wide web window (640 px and up) it is a centred `DialogContent` instead.
 */
const Sheet = DialogPrimitive.Root;

const FullWindowOverlay = Platform.OS === 'ios' ? RNFullWindowOverlay : React.Fragment;

/** Width from which web shows a centred dialog (Tailwind's `sm`). */
const WIDE_WEB = 640;

/** Whether the on-screen keyboard is up (native). The safe-area gap is dropped while it is. */
function useKeyboardShown(): boolean {
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    if (Platform.OS === 'web') return;
    const show = Keyboard.addListener('keyboardDidShow', () => setShown(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setShown(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return shown;
}

function SheetContent({
  className,
  portalHost,
  children,
  closeLabel = 'Close',
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  portalHost?: string;
  /** Accessible name of the × button. */
  closeLabel?: string;
}) {
  const { width } = useWindowDimensions();
  if (Platform.OS === 'web' && width >= WIDE_WEB) {
    return (
      <DialogContent className={cn('sm:max-w-md', className)} portalHost={portalHost} {...props}>
        {children}
      </DialogContent>
    );
  }
  return (
    <DialogPrimitive.Portal hostName={portalHost}>
      <SheetOverlay>
        <DialogPrimitive.Content
          className={cn(
            // 16 px (not rounded-2xl) so the corners are 16 dp on native, where rem is 14 px.
            'w-full shrink rounded-t-[16px] border-x border-t border-border bg-background shadow-lg shadow-black/10',
            Platform.select({
              // vh, not %: the % resolved against the sheet's own wrapper (as tall as the sheet),
              // so the body always scrolled by a tenth of its height.
              web: 'max-h-[90vh] duration-200 animate-in slide-in-from-bottom-full',
            }),
            className
          )}
          {...props}
        >
          <ModalLayer />
          <SheetBody>{children}</SheetBody>
          <DialogPrimitive.Close
            className={cn(
              // A real 48 dp box (see DialogContent).
              'absolute right-1 top-1 size-12 items-center justify-center rounded-full opacity-70 active:opacity-100',
              Platform.select({
                web: 'transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              })
            )}
            accessibilityLabel={closeLabel}
          >
            <Icon
              as={X}
              className="size-4 shrink-0 text-accent-foreground web:pointer-events-none"
            />
            <Text className="sr-only">{closeLabel}</Text>
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </SheetOverlay>
    </DialogPrimitive.Portal>
  );
}

/** Grab handle and the scrolling body, padded above the home indicator (or the keyboard). */
function SheetBody({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  return (
    <>
      {/* Decoration only: the sheet closes with the ×, the backdrop or Back. */}
      <View
        className="items-center pb-1 pt-2"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <View className="h-1 w-10 rounded-full bg-muted-foreground/40" />
      </View>
      <ScrollView
        style={{ flexGrow: 0 }}
        contentContainerStyle={{
          gap: 16,
          paddingHorizontal: 24,
          paddingTop: 8,
          paddingBottom: (keyboard ? 0 : insets.bottom) + 16,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
      >
        {children}
      </ScrollView>
    </>
  );
}

function SheetOverlay({ children }: { children: React.ReactNode }) {
  const { onOpenChange } = DialogPrimitive.useRootContext();
  const insets = useSafeAreaInsets();

  function onOverlayPress(event: GestureResponderEvent) {
    if (event.target === event.currentTarget && !event.isDefaultPrevented()) onOpenChange(false);
  }

  return (
    <FullWindowOverlay>
      <DialogPrimitive.Overlay
        className={cn(
          'absolute bottom-0 left-0 right-0 top-0 flex justify-end bg-black/50',
          Platform.select({
            web: 'fixed cursor-default animate-in fade-in-0 [&>*]:cursor-auto',
          })
        )}
        onPress={Platform.select({ web: onOverlayPress })}
        asChild={Platform.OS !== 'web'}
      >
        <NativeOnlyAnimatedView
          entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          as="Pressable"
        >
          {Platform.OS === 'web' ? (
            <>{children}</>
          ) : (
            // The app is edge to edge, so the window doesn't shrink for the keyboard: pad by its
            // height instead (as DialogKeyboardFrame does). Taps above the sheet reach the
            // backdrop, which closes it.
            <KeyboardAvoidingView
              behavior="padding"
              style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top + 8 }}
            >
              <NativeOnlyAnimatedView
                entering={SlideInDown.duration(250).reduceMotion(ReduceMotion.System)}
                exiting={SlideOutDown.duration(200).reduceMotion(ReduceMotion.System)}
                style={{ width: '100%', maxHeight: '100%' }}
              >
                {children}
              </NativeOnlyAnimatedView>
            </KeyboardAvoidingView>
          )}
        </NativeOnlyAnimatedView>
      </DialogPrimitive.Overlay>
    </FullWindowOverlay>
  );
}

export { Sheet, SheetContent };
