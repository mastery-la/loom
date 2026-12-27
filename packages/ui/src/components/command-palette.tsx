import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandList,
  CommandSeparator,
} from "@ui-sdk/react/command";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog";
import { SearchIcon } from "lucide-react";
import { Fragment, useState } from "react";

import { Kbd } from "./kbd.tsx";

import type { ReactNode } from "react";

export interface CommandPaletteAction {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly icon?: ReactNode;
  readonly onSelect: () => void;
}

export interface CommandPaletteGroup {
  readonly label: string;
  readonly actions: ReadonlyArray<CommandPaletteAction>;
}

export function CommandPalette({
  groups,
  placeholder = "Jump to a collection, create an entry, or open media…",
}: {
  readonly groups: ReadonlyArray<CommandPaletteGroup>;
  readonly placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
      <DialogTrigger
        shortcut="mod+k"
        className="border-linen-300/90 text-ink-500 hover:border-linen-400 hover:text-ink-900 flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white/90 px-3 text-xs shadow-2xs transition-all"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <SearchIcon className="text-ink-400 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Quick jump…</span>
        </span>
        <Kbd>⌘K</Kbd>
      </DialogTrigger>
      <DialogBackdrop />
      <DialogContent className="w-[min(92vw,36rem)] overflow-hidden p-0">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command
          onAction={(value) => {
            for (const group of groups) {
              const found = group.actions.find((action) => action.id === value);
              if (found) {
                setOpen(false);
                found.onSelect();
                return;
              }
            }
          }}
        >
          <div className="border-linen-200 flex items-center gap-2.5 border-b px-4 py-3">
            <SearchIcon className="text-ink-400 h-4 w-4 shrink-0" aria-hidden="true" />
            <CommandInput
              aria-label="Search Loom Studio commands"
              placeholder={placeholder}
              className="text-ink-950 placeholder:text-ink-400 w-full bg-transparent text-sm focus:outline-none"
            />
            <Kbd>Esc</Kbd>
          </div>

          <CommandEmpty className="text-ink-500 py-10 text-center text-sm">
            No matching destinations or actions.
          </CommandEmpty>

          <CommandList className="max-h-80 overflow-y-auto p-2">
            {groups.map((group, index) => (
              <Fragment key={group.label}>
                {index > 0 ? <CommandSeparator className="bg-linen-200 my-1.5 h-px" /> : null}
                <CommandGroup>
                  <CommandGroupLabel className="text-ink-400 px-2.5 py-1.5 text-[11px] font-semibold tracking-wider uppercase">
                    {group.label}
                  </CommandGroupLabel>
                  {group.actions.map((action) => (
                    <CommandItem
                      key={action.id}
                      value={action.id}
                      label={`${action.label} ${action.hint ?? ""}`.trim()}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        {action.icon ? (
                          <CommandItemIcon className="text-ink-500 shrink-0">
                            {action.icon}
                          </CommandItemIcon>
                        ) : null}
                        <span className="truncate font-medium">{action.label}</span>
                      </span>
                      {action.hint ? (
                        <span className="text-ink-400 shrink-0 font-mono text-[11px]">
                          {action.hint}
                        </span>
                      ) : null}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </Fragment>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
