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
      className={cn("text-label-primary text-[13px] font-medium tracking-[-0.01em]", className)}
      {...props}
    >
      {children}
      {required ? <span className="text-system-red ml-0.5">*</span> : null}
    </UISDKFieldLabel>
  );
}

export function FieldDescription({
  className,
  ...props
}: ComponentProps<typeof UISDKFieldDescription>) {
  return (
    <UISDKFieldDescription
      className={cn("text-label-secondary text-xs leading-relaxed", className)}
      {...props}
    />
  );
}

export function FieldError({ className, ...props }: ComponentProps<typeof UISDKFieldError>) {
  return (
    <UISDKFieldError className={cn("text-system-red text-xs font-medium", className)} {...props} />
  );
}

const controlBase =
  "w-full rounded-[10px] border border-black/[0.12] bg-white px-3 text-[13.5px] text-label-primary placeholder:text-label-tertiary shadow-[inset_0_1px_1px_rgba(0,0,0,0.02)] transition-[border-color,box-shadow,background-color] duration-150 " +
  "focus:border-accent focus:outline-none focus:ring-[3.5px] focus:ring-accent/18 " +
  "disabled:bg-fill-subtle disabled:text-label-tertiary disabled:cursor-not-allowed";

export function Input({ className, ...props }: ComponentProps<typeof UISDKInput>) {
  return <UISDKInput className={cn(controlBase, "h-9.5", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<typeof UISDKTextarea>) {
  return (
    <UISDKTextarea
      className={cn(controlBase, "min-h-24 resize-y py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}
