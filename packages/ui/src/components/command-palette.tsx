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
  placeholder = "Search Loom Studio…",
}: {
  readonly groups: ReadonlyArray<CommandPaletteGroup>;
  readonly placeholder?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => setOpen(next)}>
      <DialogTrigger
        shortcut="mod+k"
        className="text-label-secondary hover:text-label-primary focus-visible:outline-accent flex h-8.5 w-full cursor-pointer items-center justify-between gap-2 rounded-[9px] border-0 bg-black/[0.05] px-2.5 text-[13px] font-normal transition-[background-color,color] duration-150 hover:bg-black/[0.075] focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.985] motion-reduce:active:scale-100"
      >
        <span className="inline-flex items-center gap-2 truncate">
          <SearchIcon className="text-label-tertiary h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Search</span>
        </span>
        <Kbd>⌘&nbsp;K</Kbd>
      </DialogTrigger>
      <DialogBackdrop data-instant="" />
      <DialogContent data-instant="" className="w-[min(92vw,34rem)] gap-0 overflow-hidden p-0">
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <Command
          className="w-full rounded-none border-0 bg-transparent"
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
          <div className="focus-within:border-accent/40 flex items-center gap-2.5 border-b border-black/[0.08] px-4 py-3 transition-colors duration-150">
            <SearchIcon className="text-label-tertiary h-4 w-4 shrink-0" aria-hidden="true" />
            <CommandInput
              aria-label="Search Loom Studio commands"
              placeholder={placeholder}
              spellCheck={false}
              className="text-label-primary placeholder:text-label-tertiary h-auto w-full border-0 bg-transparent px-0 text-[15px] focus:outline-none"
            />
            <Kbd>Esc</Kbd>
          </div>

          <CommandEmpty className="text-label-secondary py-10 text-center text-sm empty:hidden">
            No matching results.
          </CommandEmpty>

          <CommandList className="max-h-80 overflow-y-auto overscroll-contain p-2">
            {groups.map((group, index) => (
              <Fragment key={group.label}>
                {index > 0 ? <CommandSeparator className="my-1.5 h-px bg-black/[0.06]" /> : null}
                <CommandGroup>
                  <CommandGroupLabel className="text-label-tertiary px-2.5 py-1 text-[11px] font-medium">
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
                          <CommandItemIcon className="text-label-secondary shrink-0">
                            {action.icon}
                          </CommandItemIcon>
                        ) : null}
                        <span className="truncate font-medium">{action.label}</span>
                      </span>
                      {action.hint ? (
                        <span className="shrink-0 font-mono text-[11px] opacity-65">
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
