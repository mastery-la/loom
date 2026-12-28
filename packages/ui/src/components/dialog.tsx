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
            <DialogTitle className="text-label-primary text-[17px] font-semibold tracking-[-0.02em]">
              {title}
            </DialogTitle>
            {description ? (
              <DialogDescription className="text-label-secondary text-[13px] leading-relaxed">
                {description}
              </DialogDescription>
            ) : null}
          </div>
          <DialogClose
            aria-label="Close dialog"
            className="text-label-secondary hover:text-label-primary cursor-pointer rounded-full bg-black/[0.05] p-1.5 transition-colors hover:bg-black/[0.09]"
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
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
          <AlertDialogTitle className="text-label-primary text-[17px] font-semibold tracking-[-0.02em]">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-label-secondary text-[13px] leading-relaxed">
            {description}
          </AlertDialogDescription>
        </div>
        <div className="flex items-center justify-end gap-2">
          <AlertDialogClose className="text-label-primary h-8.5 cursor-pointer rounded-[9px] border border-black/[0.1] bg-white px-3.5 text-[13px] font-medium hover:bg-black/[0.03]">
            {cancelLabel}
          </AlertDialogClose>
          <AlertDialogClose
            value="confirm"
            onClick={() => void onConfirm()}
            className="bg-system-red-solid h-8.5 cursor-pointer rounded-[9px] px-3.5 text-[13px] font-medium text-white hover:opacity-92"
          >
            {confirmLabel}
          </AlertDialogClose>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
