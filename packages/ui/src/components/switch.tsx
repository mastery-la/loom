import { Switch, SwitchThumb } from "@ui-sdk/react/switch";

import { cn } from "../cn.ts";

export interface SwitchControlProps {
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly label?: string;
  readonly description?: string;
  readonly disabled?: boolean;
  readonly className?: string;
}

export function SwitchControl({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
}: SwitchControlProps) {
  return (
    <label
      className={cn(
        "bg-surface-subtle flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-black/[0.06] px-3.5 py-3 transition-colors hover:bg-black/[0.02]",
        disabled && "cursor-not-allowed opacity-55",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        {label ? (
          <span className="text-label-primary text-[13.5px] font-medium tracking-[-0.01em]">
            {label}
          </span>
        ) : null}
        {description ? <span className="text-label-secondary text-xs">{description}</span> : null}
      </div>
      <Switch
        checked={checked}
        onCheckedChange={(next) => onCheckedChange(Boolean(next))}
        disabled={disabled}
      >
        <SwitchThumb />
      </Switch>
    </label>
  );
}
