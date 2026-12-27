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
        "border-linen-200 bg-linen-50/70 hover:bg-linen-100/70 flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-colors",
        disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        {label ? <span className="text-ink-900 text-sm font-medium">{label}</span> : null}
        {description ? <span className="text-ink-500 text-xs">{description}</span> : null}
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
