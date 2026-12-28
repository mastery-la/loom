import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";

import { cn } from "../cn.ts";

export interface SelectFieldOption {
  readonly label: string;
  readonly value: string;
}

export interface SelectFieldProps {
  readonly value: string | null;
  readonly onValueChange: (value: string | null) => void;
  readonly options: ReadonlyArray<SelectFieldOption>;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly "aria-label"?: string;
}

export function SelectField({
  value,
  onValueChange,
  options,
  placeholder = "Select…",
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
          "text-label-primary flex h-9.5 w-full cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-black/[0.12] bg-white px-3 text-[13.5px] shadow-[inset_0_1px_1px_rgba(0,0,0,0.02)] transition-[border-color,box-shadow,background-color] duration-150",
          "focus-visible:border-accent focus-visible:ring-accent/18 hover:border-black/[0.2] focus-visible:ring-[3.5px] focus-visible:outline-none",
          "disabled:bg-fill-subtle disabled:text-label-tertiary disabled:cursor-not-allowed",
          className,
        )}
      >
        <SelectValue />
        <ChevronsUpDownIcon
          className="text-label-tertiary h-3.5 w-3.5 shrink-0"
          aria-hidden="true"
        />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            <span>{option.label}</span>
            <SelectItemIndicator>
              <CheckIcon className="text-accent h-3.5 w-3.5" aria-hidden="true" />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
