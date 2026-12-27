import { cn } from "../cn.ts";

import type { HTMLAttributes, ReactNode } from "react";

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "border-linen-200 rounded-2xl border bg-white shadow-[0_1px_2px_rgba(22,21,19,0.04)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export type BadgeTone = "neutral" | "indigo" | "sage" | "ochre" | "terracotta";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-linen-200/80 text-ink-700 border-linen-300/70",
  indigo: "bg-indigo-100 text-indigo-700 border-indigo-500/20",
  sage: "bg-sage-100 text-sage-700 border-sage-600/20",
  ochre: "bg-ochre-100 text-ochre-700 border-ochre-700/20",
  terracotta: "bg-terracotta-100 text-terracotta-600 border-terracotta-600/20",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  readonly tone?: BadgeTone;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        badgeTones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { readonly status: "draft" | "published" | "archived" }) {
  const tone: BadgeTone =
    status === "published" ? "sage" : status === "draft" ? "ochre" : "neutral";
  const dot =
    status === "published" ? "bg-sage-600" : status === "draft" ? "bg-ochre-700" : "bg-ink-400";

  return (
    <Badge tone={tone}>
      <span className={cn("h-1.5 w-1.5 rounded-full", dot)} aria-hidden="true" />
      <span className="capitalize">{status}</span>
    </Badge>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  readonly eyebrow?: string;
  readonly title: string;
  readonly description?: string;
  readonly actions?: ReactNode;
}) {
  return (
    <div className="border-linen-200 flex flex-col gap-4 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow ? (
          <p className="text-xs font-semibold tracking-wider text-indigo-600 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-ink-950 font-serif text-3xl font-semibold tracking-tight">{title}</h1>
        {description ? (
          <p className="text-ink-500 max-w-2xl text-sm leading-relaxed">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly description: string;
  readonly action?: ReactNode;
}) {
  return (
    <div className="border-linen-300 bg-linen-50/70 flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-14 text-center">
      <div className="ring-linen-200 mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-2xs ring-1">
        {icon}
      </div>
      <h3 className="text-ink-950 font-serif text-lg font-semibold">{title}</h3>
      <p className="text-ink-500 mt-1 max-w-sm text-sm">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
