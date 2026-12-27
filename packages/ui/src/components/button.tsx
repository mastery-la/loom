import { Button as UISDKButton } from "@ui-sdk/react/button";

import { cn } from "../cn.ts";

import type { ButtonProps as UISDKButtonProps } from "@ui-sdk/react/button";

export type ButtonVariant = "solid" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends UISDKButtonProps {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  solid:
    "bg-indigo-600 text-white border border-indigo-700/20 shadow-xs hover:bg-indigo-700 active:translate-y-[0.5px]",
  secondary:
    "bg-white text-ink-900 border border-linen-300 shadow-2xs hover:bg-linen-50 hover:border-linen-400",
  ghost:
    "bg-transparent text-ink-700 border border-transparent hover:bg-linen-200/70 hover:text-ink-950",
  danger:
    "bg-terracotta-600 text-white border border-terracotta-600 shadow-xs hover:bg-terracotta-500",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-9.5 px-4 text-sm gap-2 rounded-xl",
  lg: "h-11 px-5 text-sm gap-2 rounded-xl",
};

export function Button({ variant = "secondary", size = "md", className, ...props }: ButtonProps) {
  return (
    <UISDKButton
      className={cn(
        "inline-flex cursor-pointer items-center justify-center font-medium transition-all select-none",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500",
        "disabled:cursor-not-allowed disabled:opacity-50 data-[pending]:cursor-wait data-[pending]:opacity-75",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}
