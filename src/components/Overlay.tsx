import { Fragment, type ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, DropdownMenu, Popover as RPopover, Tooltip as RTooltip } from "radix-ui";
import { cn } from "@/lib/cn";
import { useReturnFocus } from "@/lib/useReturnFocus";
import { IconButton } from "@/components/Button";

/*
 * Floating surfaces ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Overlay, 2026-11-02).
 */

const floating =
  "z-50 animate-pop-in rounded-card bg-bg-elevated text-label shadow-float outline-none";

export interface PopoverProps {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

export function Popover({
  trigger,
  children,
  align = "start",
  open,
  onOpenChange,
  className,
}: PopoverProps) {
  return (
    <RPopover.Root open={open} onOpenChange={onOpenChange}>
      <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          align={align}
          sideOffset={6}
          collisionPadding={12}
          className={cn(floating, "p-4", className)}
        >
          {children}
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  );
}

export interface MenuItem {
  key: string;
  label: ReactNode;
  /** A second line saying what it does. */
  description?: string;
  icon?: ReactNode;
  /** Starts a new group, under this heading. */
  heading?: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

/** A menu for row actions. */
export function Menu({
  trigger,
  items,
  align = "end",
}: {
  trigger: ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={4}
          collisionPadding={12}
          className={cn(floating, "max-h-[var(--radix-dropdown-menu-content-available-height)] w-max min-w-44 max-w-[calc(100vw-24px)] overflow-y-auto p-1")}
        >
          {items.map((item) => (
            <Fragment key={item.key}>
            {item.heading ? (
              <DropdownMenu.Label className="px-3 pb-1 pt-2 text-footnote font-medium text-label-secondary">{item.heading}</DropdownMenu.Label>
            ) : null}
            <DropdownMenu.Item
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={cn(
                "group flex min-h-8 cursor-default select-none items-center gap-3 whitespace-nowrap rounded-[6px] px-3 text-body outline-none [&_svg]:size-4 [&_svg]:shrink-0",
                item.description && "py-2",
                "data-[disabled]:opacity-40 data-[highlighted]:bg-accent-fill data-[highlighted]:text-on-accent",
                item.destructive && "text-red-text",
              )}
            >
              {item.icon}
              {item.description ? (
                <span className="flex flex-col">
                  <span className="font-medium">{item.label}</span>
                  <span className="text-footnote text-label-secondary group-data-[highlighted]:text-on-accent">{item.description}</span>
                </span>
              ) : (
                item.label
              )}
            </DropdownMenu.Item>
            </Fragment>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Supplementary hint only; never the sole place important information lives. */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <RTooltip.Provider delayDuration={400}>
      <RTooltip.Root>
        <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
        <RTooltip.Portal>
          <RTooltip.Content
            sideOffset={6}
            className={cn(floating, "max-w-64 rounded-control px-2.5 py-1.5 text-footnote")}
          >
            {content}
          </RTooltip.Content>
        </RTooltip.Portal>
      </RTooltip.Root>
    </RTooltip.Provider>
  );
}

/** Right-hand side sheet (e.g. evidence). Full-width on phones. */
export function Inspector({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  children: ReactNode;
}) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-[rgb(0_0_0/0.2)] lg:bg-transparent" />
        <Dialog.Content
          {...returnFocus}
          className="fixed inset-y-0 right-0 z-50 flex w-full animate-slide-in-right flex-col border-l border-separator bg-bg-elevated shadow-float outline-none sm:w-[400px]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-separator px-5 py-3">
            <Dialog.Title className="text-title-3">{title}</Dialog.Title>
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
            <Dialog.Close asChild>
              <IconButton label="Close" icon={<X aria-hidden />} size="sm" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
