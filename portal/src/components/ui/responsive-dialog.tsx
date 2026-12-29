"use client";

import { X } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useSyncExternalStore,
} from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Drawer } from "vaul";

import { cn } from "@/lib/utils";
import { Button } from "./button";

const DESKTOP_QUERY = "(min-width: 640px)";
const getServerSnapshot = () => false;

function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const mediaQuery = window.matchMedia(query);
      mediaQuery.addEventListener("change", onStoreChange);
      return () => mediaQuery.removeEventListener("change", onStoreChange);
    },
    [query],
  );
  const getSnapshot = useCallback(() => window.matchMedia(query).matches, [query]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

type ResponsiveDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
  closeLabel?: string;
  nested?: boolean;
};

function DialogBody({
  children,
  footer,
  bodyClassName,
}: Pick<ResponsiveDialogProps, "children" | "footer" | "bodyClassName">) {
  return (
    <>
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain",
          footer && "pb-32 sm:pb-24",
          bodyClassName,
        )}
      >
        {children}
      </div>
      {footer ? (
        <footer className="absolute inset-x-0 bottom-0 z-10 border-t border-border/50 bg-card/70 p-5 backdrop-blur-[2px] supports-[backdrop-filter]:bg-card/20">
          {footer}
        </footer>
      ) : null}
    </>
  );
}

/**
 * A controlled dialog that uses a centered Radix dialog on desktop and a
 * swipe-to-close Vaul drawer on mobile. Domain permissions and mutations stay
 * in the feature that composes this primitive.
 */
function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  eyebrow,
  description,
  children,
  footer,
  className,
  bodyClassName,
  closeLabel = "Хаах",
  nested = false,
}: ResponsiveDialogProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  if (isDesktop) {
    return (
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-[rgb(32_10_16/58%)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
          <DialogPrimitive.Content
            className={cn(
              "fixed top-1/2 left-1/2 z-[81] flex max-h-[calc(100dvh-2.5rem)] w-[calc(100%-2.5rem)] max-w-[45rem] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-card shadow-[0_24px_80px_rgb(32_10_16/30%)] outline-none duration-200 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95",
              className,
            )}
          >
            <header className="flex shrink-0 items-start justify-between gap-4 border-b p-5">
              <div className="min-w-0">
                {eyebrow ? (
                  <p className="text-xs font-bold tracking-[0.12em] text-primary">{eyebrow}</p>
                ) : null}
                <DialogPrimitive.Title className="mt-1 font-serif text-2xl">
                  {title}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="sr-only">
                  {description}
                </DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close asChild>
                <Button type="button" variant="ghost" size="icon" aria-label={closeLabel}>
                  <X aria-hidden="true" />
                </Button>
              </DialogPrimitive.Close>
            </header>
            <DialogBody footer={footer} bodyClassName={bodyClassName}>
              {children}
            </DialogBody>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    );
  }

  const MobileDrawerRoot = nested ? Drawer.NestedRoot : Drawer.Root;

  return (
    <MobileDrawerRoot
      open={open}
      onOpenChange={onOpenChange}
      direction="bottom"
      handleOnly
      autoFocus
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-[rgb(32_10_16/58%)]" />
        <Drawer.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-[81] flex max-h-[94dvh] flex-col overflow-hidden rounded-t-xl border border-b-0 bg-card shadow-[0_-16px_60px_rgb(32_10_16/24%)] outline-none",
            className,
          )}
        >
          <div className="shrink-0 py-3">
            <Drawer.Handle className="bg-border" />
          </div>
          <header className="flex shrink-0 items-start justify-between gap-4 border-b px-5 pb-5">
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-xs font-bold tracking-[0.12em] text-primary">{eyebrow}</p>
              ) : null}
              <Drawer.Title className="mt-1 font-serif text-2xl">{title}</Drawer.Title>
              <Drawer.Description className="sr-only">
                {description}
              </Drawer.Description>
            </div>
            <Drawer.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={closeLabel}>
                <X aria-hidden="true" />
              </Button>
            </Drawer.Close>
          </header>
          <DialogBody footer={footer} bodyClassName={bodyClassName}>
            {children}
          </DialogBody>
        </Drawer.Content>
      </Drawer.Portal>
    </MobileDrawerRoot>
  );
}

export { ResponsiveDialog, type ResponsiveDialogProps };
