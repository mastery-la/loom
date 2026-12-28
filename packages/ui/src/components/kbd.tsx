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
        "text-label-secondary inline-flex items-center rounded-[5px] border border-black/[0.08] bg-black/[0.04] px-1.5 py-0.5 font-sans text-[11px] leading-none font-medium",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
