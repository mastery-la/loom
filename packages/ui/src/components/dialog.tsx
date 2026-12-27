import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import {
  Dialog,
  DialogBackdrop,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { XIcon } from "lucide-react";

import { cn } from "../cn.ts";

import type { ReactNode } from "react";

export interface ModalDialogProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly trigger?: ReactNode;
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
  readonly className?: string;
}

export function ModalDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  children,
  className,
}: ModalDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      {trigger ? (
        <DialogTrigger render={<span className="inline-flex" />}>{trigger}</DialogTrigger>
      ) : null}
      <DialogBackdrop />
      <DialogContent className={cn("space-y-5", className)}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <DialogTitle className="text-ink-950 font-serif text-xl font-semibold">
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="text-ink-500 text-sm">{description}</DialogDescription>
            ) : null}
          </div>
          <DialogClose
            aria-label="Close dialog"
            className="text-ink-400 hover:bg-linen-100 hover:text-ink-900 cursor-pointer rounded-lg p-1.5 transition-colors"
          >
            <XIcon className="h-4 w-4" aria-hidden="true" />
          </DialogClose>
        </div>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export interface ConfirmDialogProps {
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly trigger?: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => onOpenChange?.(next)}>
      {trigger ? (
        <AlertDialogTrigger render={<span className="inline-flex" />}>{trigger}</AlertDialogTrigger>
      ) : null}
      <AlertDialogBackdrop />
      <AlertDialogContent className="space-y-5">
        <div className="space-y-1.5">
          <AlertDialogTitle className="text-ink-950 font-serif text-xl font-semibold">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-ink-500 text-sm leading-relaxed">
            {description}
          </AlertDialogDescription>
        </div>
        <div className="flex items-center justify-end gap-2.5">
          <AlertDialogClose className="border-linen-300 text-ink-700 hover:bg-linen-50 h-9 cursor-pointer rounded-xl border bg-white px-4 text-sm font-medium">
            {cancelLabel}
          </AlertDialogClose>
          <AlertDialogClose
            value="confirm"
            onClick={() => void onConfirm()}
            className="bg-terracotta-600 hover:bg-terracotta-500 h-9 cursor-pointer rounded-xl px-4 text-sm font-medium text-white"
          >
            {confirmLabel}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
