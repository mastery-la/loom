import { cn } from "../cn.ts";

export function Skeleton({ className }: { readonly className?: string }) {
  return (
    <div aria-hidden="true" className={cn("loom-shimmer rounded-lg bg-black/[0.06]", className)} />
  );
}

export function ListRowSkeleton({ rows = 4 }: { readonly rows?: number }) {
  return (
    <div className="divide-y divide-black/[0.06]">
      {Array.from({ length: rows }, (_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-5 py-3.5">
          <div className="w-full max-w-md space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function MediaGridSkeleton({ count = 8 }: { readonly count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }, (_, idx) => (
        <div key={idx} className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
          <Skeleton className="aspect-4/3 w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
