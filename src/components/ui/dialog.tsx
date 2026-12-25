import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// History entry of a dialog that closed a moment ago.
let spare: string | undefined;

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  const { open, onOpenChange } = props;
  const onChange = React.useRef(onOpenChange);
  React.useLayoutEffect(() => {
    onChange.current = onOpenChange;
  });
  React.useEffect(() => {
    if (!open) return;
    // A same-address entry lets Android Back dismiss the topmost dialog first.
    let id = "";
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (spare && history.state?.overlay === spare) {
        // This dialog replaces one that just closed, so it takes over the entry.
        id = spare;
      } else {
        id = crypto.randomUUID();
        history.pushState({ ...history.state, overlay: id }, "");
      }
      spare = undefined;
    });

    function back() {
      if (id && history.state?.overlay !== id) onChange.current?.(false);
    }
    window.addEventListener("popstate", back);
    return () => {
      active = false;
      window.removeEventListener("popstate", back);
      if (!id || history.state?.overlay !== id) return;
      spare = id;
      setTimeout(() => {
        if (spare !== id) return;
        spare = undefined;
        if (history.state?.overlay === id) history.back();
      });
    };
  }, [open]);
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/65",
        className
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  onOpenAutoFocus,
  onCloseAutoFocus,
  closeButton = true,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { closeButton?: boolean }) {
  const trigger = React.useRef<HTMLElement | null>(null);
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          trigger.current = document.activeElement as HTMLElement | null;
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          if (event.defaultPrevented) return;
          event.preventDefault();
          if (!document.querySelector("[role=dialog][data-state=open]"))
            trigger.current?.focus({ preventScroll: true });
        }}
        className={cn(
          "popup bg-card border-input fixed left-1/2 z-[51] grid w-[calc(100vw-2rem)] max-w-[1080px] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-auto overscroll-contain rounded-lg border p-5",
          className
        )}
        {...props}
      >
        {children}
        {closeButton && (
          <DialogPrimitive.Close
            aria-label="close"
            className="ring-offset-background focus:ring-ring data-[state=open]:bg-secondary absolute top-1 right-1 grid size-9 place-items-center rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none"
          >
            <XIcon className="size-4" />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...props}
    />
  );
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn("flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)}
      {...props}
    />
  );
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold tracking-tight", className)}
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
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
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
