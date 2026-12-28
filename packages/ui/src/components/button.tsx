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
    "bg-accent text-white border border-transparent shadow-[0_1px_2px_rgba(0,113,227,0.28)] hover:bg-accent-hover active:bg-accent-active",
  secondary:
    "bg-white text-label-primary border border-black/[0.1] shadow-[0_1px_1px_rgba(0,0,0,0.04)] hover:bg-black/[0.025] active:bg-black/[0.05]",
  ghost:
    "bg-transparent text-label-secondary border border-transparent hover:bg-black/[0.05] hover:text-label-primary active:bg-black/[0.08]",
  danger:
    "bg-system-red-solid text-white border border-transparent shadow-[0_1px_2px_rgba(255,59,48,0.25)] hover:opacity-92",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-7.5 px-2.5 text-xs gap-1.5 rounded-lg",
  md: "h-8.5 px-3.5 text-[13px] gap-1.5 rounded-[9px]",
  lg: "h-10.5 px-5 text-sm gap-2 rounded-[11px]",
};

export function buttonVariants({
  variant = "secondary",
  size = "md",
  className,
}: {
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly className?: string;
} = {}): string {
  return cn(
    "inline-flex cursor-pointer items-center justify-center font-medium tracking-[-0.01em] select-none",
    "transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-150 ease-[var(--ease-out)]",
    "active:scale-[0.97] motion-reduce:active:scale-100",
    "focus-visible:outline-accent focus-visible:outline-2 focus-visible:outline-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 data-[pending]:cursor-wait data-[pending]:opacity-70",
    variantClasses[variant],
    sizeClasses[size],
    className,
  );
}

export function Button({ variant = "secondary", size = "md", className, ...props }: ButtonProps) {
  return (
    <UISDKButton
      className={
        typeof className === "function"
          ? (state) => buttonVariants({ variant, size, className: className(state) })
          : buttonVariants({ variant, size, className })
      }
      {...props}
    />
  );
}
