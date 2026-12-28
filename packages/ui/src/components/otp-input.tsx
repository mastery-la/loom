import { OTPInput, OTPInputGroup, OTPInputSeparator, OTPInputSlot } from "@ui-sdk/react/otp-input";
import { MinusIcon } from "lucide-react";

import type { ComponentProps } from "react";

export type OTPCodeInputProps = Omit<ComponentProps<typeof OTPInput>, "children">;

export function OTPCodeInput({ maxLength = 6, ...props }: OTPCodeInputProps) {
  const half = Math.floor(maxLength / 2);
  const firstHalf = Array.from({ length: half }, (_, i) => i);
  const secondHalf = Array.from({ length: maxLength - half }, (_, i) => i + half);

  return (
    <OTPInput maxLength={maxLength} pattern="digits" inputMode="numeric" {...props}>
      <OTPInputGroup>
        {firstHalf.map((index) => (
          <OTPInputSlot key={index} index={index} />
        ))}
      </OTPInputGroup>
      <OTPInputSeparator className="text-label-tertiary">
        <MinusIcon className="h-3.5 w-3.5" aria-hidden="true" />
      </OTPInputSeparator>
      <OTPInputGroup>
        {secondHalf.map((index) => (
          <OTPInputSlot key={index} index={index} />
        ))}
      </OTPInputGroup>
    </OTPInput>
  );
}
