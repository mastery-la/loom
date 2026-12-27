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
        "flex items-center justify-between gap-4 rounded-xl border border-linen-200 bg-linen-50/70 px-4 py-3 cursor-pointer transition-colors hover:bg-linen-100/70",
        disabled && "opacity-60 cursor-not-allowed",
        className,
      )}
    >
      <div className="flex flex-col gap-0.5">
        {label ? <span className="text-sm font-medium text-ink-900">{label}</span> : null}
        {description ? <span className="text-xs text-ink-500">{description}</span> : null}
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
