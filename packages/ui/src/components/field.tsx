import {
  Field as UISDKField,
  FieldDescription as UISDKFieldDescription,
  FieldError as UISDKFieldError,
  FieldLabel as UISDKFieldLabel,
} from "@ui-sdk/react/field";
import { Input as UISDKInput } from "@ui-sdk/react/input";
import { Textarea as UISDKTextarea } from "@ui-sdk/react/textarea";

import { cn } from "../cn.ts";

import type { ComponentProps, ReactNode } from "react";

export function Field({ className, ...props }: ComponentProps<typeof UISDKField>) {
  return <UISDKField className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function FieldLabel({
  className,
  required,
  children,
  ...props
}: Omit<ComponentProps<typeof UISDKFieldLabel>, "children"> & {
  readonly required?: boolean;
  readonly children?: ReactNode;
}) {
  return (
    <UISDKFieldLabel
      className={cn("text-ink-700 text-xs font-semibold tracking-wide", className)}
      {...props}
    >
      {children}
      {required ? <span className="text-terracotta-600 ml-1">*</span> : null}
    </UISDKFieldLabel>
  );
}

export function FieldDescription({
  className,
  ...props
}: ComponentProps<typeof UISDKFieldDescription>) {
  return (
    <UISDKFieldDescription
      className={cn("text-ink-500 text-xs leading-relaxed", className)}
      {...props}
    />
  );
}

export function FieldError({ className, ...props }: ComponentProps<typeof UISDKFieldError>) {
  return (
    <UISDKFieldError
      className={cn("text-terracotta-600 text-xs font-medium", className)}
      {...props}
    />
  );
}

const controlBase =
  "w-full rounded-xl border border-linen-300 bg-white px-3.5 text-sm text-ink-950 placeholder:text-ink-400 transition-colors " +
  "focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-500/15 " +
  "disabled:bg-linen-100 disabled:text-ink-400 disabled:cursor-not-allowed";

export function Input({ className, ...props }: ComponentProps<typeof UISDKInput>) {
  return <UISDKInput className={cn(controlBase, "h-10", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<typeof UISDKTextarea>) {
  return (
    <UISDKTextarea
      className={cn(controlBase, "min-h-24 resize-y py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}
