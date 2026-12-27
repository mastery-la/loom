import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "../cn.ts";

export interface SelectFieldOption {
  readonly label: string;
  readonly value: string;
}

export interface SelectFieldProps {
  readonly value: string | null;
  readonly onValueChange: (value: string | null) => void;
  readonly options: readonly SelectFieldOption[];
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly "aria-label"?: string;
}

export function SelectField({
  value,
  onValueChange,
  options,
  placeholder = "Choose an option",
  disabled,
  className,
  "aria-label": ariaLabel,
}: SelectFieldProps) {
  return (
    <Select
      items={options.map((o) => ({ value: o.value, label: o.label }))}
      value={value}
      onValueChange={(next) => onValueChange(typeof next === "string" ? next : null)}
      placeholder={placeholder}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-linen-300 bg-white px-3.5 text-sm text-ink-950 transition-colors cursor-pointer",
          "hover:border-linen-400 focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-indigo-500/15",
          "disabled:bg-linen-100 disabled:text-ink-400 disabled:cursor-not-allowed",
          className,
        )}
      >
        <SelectValue />
        <ChevronDownIcon className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span>{option.label}</span>
            <SelectItemIndicator>
              <CheckIcon className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
