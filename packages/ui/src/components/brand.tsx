import { cn } from "../cn.ts";

export function LoomMark({ className }: { readonly className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-7", className)}
    >
      <rect
        x="2"
        y="2"
        width="28"
        height="28"
        rx="8"
        fill="#2B4778"
      />
      {/* Warp threads (vertical) */}
      <path
        d="M11 8V24M16 8V24M21 8V24"
        stroke="#E8EEF7"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {/* Weft shuttle threads (woven horizontal) */}
      <path
        d="M8 12H13.5M18.5 12H24"
        stroke="#FCFBF8"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 16H24"
        stroke="#E5B98A"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 20H13.5M18.5 20H24"
        stroke="#FCFBF8"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LoomWordmark({
  subtitle,
  className,
}: {
  readonly subtitle?: string;
  readonly className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <LoomMark className="h-8 w-8 shrink-0" />
      <div className="flex flex-col leading-none">
        <span className="font-serif text-xl font-semibold tracking-tight text-ink-950">
          Loom
        </span>
        {subtitle ? (
          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-ink-500 uppercase">
            {subtitle}
          </span>
        ) : null}
      </div>
    </div>
  );
}
