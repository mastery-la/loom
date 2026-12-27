import {
  Field as UISDKField,
  FieldDescription as UISDKFieldDescription,
  FieldError as UISDKFieldError,
  FieldLabel as UISDKFieldLabel,
} from "@ui-sdk/react/field";
import { Input as UISDKInput } from "@ui-sdk/react/input";
import { Textarea as UISDKTextarea } from "@ui-sdk/react/textarea";
import type * as React from "react";
import { cn } from "../cn.ts";

export function Field({
  className,
  ...props
}: React.ComponentProps<typeof UISDKField>) {
  return <UISDKField className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export function FieldLabel({
  className,
  required,
  children,
  ...props
}: Omit<React.ComponentProps<typeof UISDKFieldLabel>, "children"> & {
  readonly required?: boolean;
  readonly children?: React.ReactNode;
}) {
  return (
    <UISDKFieldLabel
      className={cn("text-xs font-semibold tracking-wide text-ink-700", className)}
      {...props}
    >
      {children}
      {required ? <span className="ml-1 text-terracotta-600">*</span> : null}
    </UISDKFieldLabel>
  );
}

export function FieldDescription({
  className,
  ...props
}: React.ComponentProps<typeof UISDKFieldDescription>) {
  return (
    <UISDKFieldDescription
      className={cn("text-xs leading-relaxed text-ink-500", className)}
      {...props}
    />
  );
}

export function FieldError({
  className,
  ...props
}: React.ComponentProps<typeof UISDKFieldError>) {
  return (
    <UISDKFieldError
      className={cn("text-xs font-medium text-terracotta-600", className)}
      {...props}
    />
  );
}

const controlBase =
  "w-full rounded-xl border border-linen-300 bg-white px-3.5 text-sm text-ink-950 placeholder:text-ink-400 transition-colors " +
  "focus:border-indigo-500 focus:outline-none focus:ring-3 focus:ring-indigo-500/15 " +
  "disabled:bg-linen-100 disabled:text-ink-400 disabled:cursor-not-allowed";

export function Input({
  className,
  ...props
}: React.ComponentProps<typeof UISDKInput>) {
  return <UISDKInput className={cn(controlBase, "h-10", className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.ComponentProps<typeof UISDKTextarea>) {
  return (
    <UISDKTextarea
      className={cn(controlBase, "min-h-24 py-2.5 leading-relaxed resize-y", className)}
      {...props}
    />
  );
}
