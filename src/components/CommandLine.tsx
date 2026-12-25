import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useNotes } from "@/api/notes";
import { useSections } from "@/api/sections";
import { useVaultFiles } from "@/api/vault";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { suggest, type Action, type Suggestion } from "@/lib/commands";
import { sectionsWithCounts } from "@/lib/sectionsUI";
import { cn } from "@/lib/utils";

interface CommandLineProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRun: (action: Action) => void;
}

function Prompt({ onOpenChange, onRun }: Omit<CommandLineProps, "open">) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [line, setLine] = useState("");
  const [selected, setSelected] = useState(0);
  const { data: notes } = useNotes();
  const { data: sections } = useSections();
  const { data: files } = useVaultFiles(/^[\s:]*vault\s/i.test(line));
  const { suggestions, problem } = useMemo(
    () =>
      suggest(line, {
        notes: notes ?? [],
        sections: sectionsWithCounts(sections, notes),
        files: files ?? [],
      }),
    [line, notes, sections, files]
  );
  const index = Math.min(selected, suggestions.length - 1);
  const suggestion: Suggestion | undefined = suggestions[index];

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView?.({ block: "nearest" });
  }, [index]);

  function write(text: string) {
    setLine(text);
    setSelected(0);
    input.current?.focus();
  }

  function run({ line, action }: Suggestion) {
    if (!action) return write(`${line} `);
    onOpenChange(false);
    onRun(action);
  }

  function onKeyDown(event: KeyboardEvent) {
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move) {
      event.preventDefault();
      setSelected((index + move + suggestions.length) % (suggestions.length || 1));
    }
    if (event.key === "Tab" && suggestion) {
      event.preventDefault();
      const complete = suggestion.action ? suggestion.line : `${suggestion.line} `;
      if (complete === line) setSelected((index + 1) % suggestions.length);
      else write(complete);
    }
  }

  return (
    <>
      <ul id={id} ref={list} role="listbox" aria-label="suggestions" className="scroll">
        {suggestions.map((item, i) => (
          <li
            key={`${i} ${item.line}`}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === index}
            className={cn(
              "flex min-h-11 cursor-pointer items-center gap-4 px-4 md:min-h-9",
              i === index && "bg-accent"
            )}
            onPointerMove={() => setSelected(i)}
            onClick={() => run(item)}
          >
            <span className={cn("truncate", i === index && "text-primary")}>{item.line}</span>
            <span className="muted ml-auto shrink-0 truncate text-xs">{item.hint}</span>
          </li>
        ))}
      </ul>
      {problem && (
        <p role="status" className="text-destructive px-4 py-2 [overflow-wrap:anywhere]">
          {problem}
        </p>
      )}
      <form
        className="bg-secondary flex min-h-12 shrink-0 items-center border-t pl-4 md:min-h-10"
        onSubmit={(event) => {
          event.preventDefault();
          if (suggestion) run(suggestion);
        }}
      >
        <span aria-hidden className="text-primary font-bold">
          :
        </span>
        <input
          ref={input}
          autoFocus
          role="combobox"
          aria-label="command"
          aria-expanded={suggestions.length > 0}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={suggestion && `${id}-${index}`}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className="min-h-10 flex-1 px-1 outline-none!"
          value={line}
          onChange={(event) => write(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button type="button" className="action text-xs" onClick={() => onOpenChange(false)}>
          esc
        </button>
      </form>
    </>
  );
}

export default function CommandLine({ open, ...actions }: CommandLineProps) {
  return (
    <Dialog open={open} onOpenChange={actions.onOpenChange}>
      <DialogContent className="prompt flex flex-col" closeButton={false}>
        <DialogTitle className="sr-only">command line</DialogTitle>
        <Prompt {...actions} />
      </DialogContent>
    </Dialog>
  );
}
