import { cn } from "../cn.ts";

import type { ReactNode } from "react";

export function Kbd({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <kbd
      className={cn(
        "border-linen-300 bg-linen-100 text-ink-500 inline-flex items-center rounded-md border px-1.5 py-0.5 font-mono text-[10px] leading-none font-medium shadow-[0_1px_0_rgba(22,21,19,0.06)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
