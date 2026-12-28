import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";

import { cn } from "../cn.ts";

import type { ReactNode } from "react";

export interface TabItem {
  readonly value: string;
  readonly label: string;
  readonly badge?: string | number;
  readonly content: ReactNode;
}

export interface LoomTabsProps {
  readonly items: ReadonlyArray<TabItem>;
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
        if (next) {
          onValueChange?.(next);
        }
      }}
      className={cn("space-y-3.5", className)}
    >
      <TabsList aria-label={ariaLabel}>
        {items.map((item) => (
          <TabsTab key={item.value} value={item.value}>
            <span className="inline-flex items-center gap-1.5">
              {item.label}
              {item.badge !== undefined ? (
                <span className="text-label-secondary rounded-full bg-black/[0.06] px-1.5 py-0.5 text-[10px] font-semibold">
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
