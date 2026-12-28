import { cn } from "../cn.ts";

export function LoomMark({ className }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={cn("h-7 w-7", className)}>
      <defs>
        <linearGradient
          id="loom-app-icon"
          x1="16"
          y1="1"
          x2="16"
          y2="31"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2C2C2E" />
          <stop offset="1" stopColor="#141416" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="29" height="29" rx="7.5" fill="url(#loom-app-icon)" />
      <rect
        x="1.75"
        y="1.75"
        width="28.5"
        height="28.5"
        rx="7.25"
        stroke="white"
        strokeOpacity="0.14"
        strokeWidth="0.5"
      />
      <rect x="9.5" y="9" width="3.2" height="14" rx="1.6" fill="#FFFFFF" />
      <rect x="14.6" y="13.5" width="8" height="3.2" rx="1.6" fill="#FFFFFF" fillOpacity="0.55" />
      <rect x="9.5" y="19.8" width="13.1" height="3.2" rx="1.6" fill="#FFFFFF" />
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
      <LoomMark className="h-7 w-7 shrink-0" />
      <div className="flex flex-col leading-none">
        <span className="text-label-primary text-[15px] font-semibold tracking-[-0.02em]">
          Loom
        </span>
        {subtitle ? (
          <span className="text-label-secondary mt-0.5 text-[11px] font-medium">{subtitle}</span>
        ) : null}
      </div>
    </div>
  );
}
