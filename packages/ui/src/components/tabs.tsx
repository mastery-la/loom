import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
} from "@ui-sdk/react/tabs";
import type * as React from "react";
import { cn } from "../cn.ts";

export interface TabItem {
  readonly value: string;
  readonly label: string;
  readonly badge?: string | number;
  readonly content: React.ReactNode;
}

export interface LoomTabsProps {
  readonly items: readonly TabItem[];
  readonly value?: string;
  readonly defaultValue?: string;
  readonly onValueChange?: (value: string) => void;
  readonly ariaLabel?: string;
  readonly className?: string;
}

export function LoomTabs({
  items,
  value,
  defaultValue,
  onValueChange,
  ariaLabel = "Sections",
  className,
}: LoomTabsProps) {
  return (
    <Tabs
      value={value}
      defaultValue={defaultValue ?? items[0]?.value}
      onValueChange={(next) => {
        if (next) onValueChange?.(next);
      }}
      className={cn("space-y-4", className)}
    >
      <TabsList aria-label={ariaLabel}>
        {items.map((item) => (
          <TabsTab key={item.value} value={item.value}>
            <span className="inline-flex items-center gap-1.5">
              {item.label}
              {item.badge !== undefined ? (
                <span className="rounded-full bg-linen-300/70 px-1.5 py-0.5 text-[10px] font-semibold text-ink-700">
                  {item.badge}
                </span>
              ) : null}
            </span>
          </TabsTab>
        ))}
        <TabsIndicator />
      </TabsList>
      {items.map((item) => (
        <TabsPanel key={item.value} value={item.value}>
          {item.content}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
