import { cn } from "../cn.ts";

import type { HTMLAttributes, ReactNode } from "react";

export function Card({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)]",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red";

const badgeTones: Record<BadgeTone, string> = {
  neutral: "bg-black/[0.05] text-label-secondary",
  blue: "bg-accent-soft text-accent",
  green: "bg-system-green-soft text-system-green",
  amber: "bg-system-amber-soft text-system-amber",
  red: "bg-system-red-soft text-system-red",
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
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-[-0.005em]",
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
    status === "published" ? "green" : status === "draft" ? "amber" : "neutral";
  const dot =
    status === "published"
      ? "bg-system-green-dot"
      : status === "draft"
        ? "bg-system-amber-dot"
        : "bg-label-tertiary";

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
    <div className="flex flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        {eyebrow ? <p className="text-label-secondary text-xs font-medium">{eyebrow}</p> : null}
        <h1 className="text-label-primary text-[28px] leading-tight font-semibold tracking-[-0.03em] text-balance">
          {title}
        </h1>
        {description ? (
          <p className="text-label-secondary max-w-xl text-sm leading-relaxed text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-black/[0.06] bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="bg-fill-subtle text-label-secondary mb-3.5 flex h-11 w-11 items-center justify-center rounded-2xl">
        {icon}
      </div>
      <h3 className="text-label-primary text-[15px] font-semibold tracking-[-0.015em]">{title}</h3>
      <p className="text-label-secondary mt-1 max-w-xs text-[13px] leading-relaxed">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
