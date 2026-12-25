import { useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Ellipsis,
  Folder,
  FolderOpen,
  ListFilter,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DEFAULT_SECTION } from "@/api/notes";
import {
  useCreateSection,
  useDeleteSection,
  useRenameSection,
  useReorderSections,
  type Section,
} from "@/api/sections";
import Pane from "@/components/Pane";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { reportError } from "@/lib/interface";
import { cn } from "@/lib/utils";

interface SectionsProps {
  sections: Section[];
  selected: string;
  onSelect: (id: string) => void;
  compact: boolean;
}

type ButtonProps = Omit<SectionsProps, "sections"> & { section: Section; strip?: boolean };

function SectionButton({ section, selected, onSelect, compact, strip }: ButtonProps) {
  const { _id, title, noteCount } = section;
  const current = selected === _id;
  const { setNodeRef, isOver } = useDroppable({
    id: compact && !strip ? `manage-${_id}` : `section-${_id}`,
    disabled: compact && !strip,
  });
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (current) ref.current?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [current]);
  const Icon = current ? FolderOpen : Folder;
  return (
    <button
      ref={(node) => {
        ref.current = node;
        setNodeRef(node);
      }}
      aria-current={current ? "true" : undefined}
      title={title}
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-2 px-3 text-left",
        strip ? "max-w-52 shrink-0 border-b-2 border-transparent" : "flex-1",
        current && "text-primary font-semibold",
        strip && current && "border-primary",
        isOver && "bg-primary/15 ring-primary ring-2 ring-inset"
      )}
      onClick={() => onSelect(_id)}
    >
      {!strip && <Icon size={16} className={current ? "" : "muted"} />}
      <span className="truncate">{title}</span>
      <span className={cn("text-xs", !strip && "ml-auto", !current && "muted")}>
        {noteCount ?? 0}
      </span>
    </button>
  );
}

function SectionName({ section, close }: { section?: Section; close: () => void }) {
  const [name, setName] = useState(section?.title ?? "");
  const create = useCreateSection();
  const rename = useRenameSection();
  const pending = create.isPending || rename.isPending;
  const title = name.trim();
  function save() {
    if (!title || pending) return;
    if (section) {
      if (title === section.title) return close();
      rename.mutate({ _id: section._id, title }, { onError: reportError, onSuccess: close });
    } else create.mutate(title, { onError: reportError, onSuccess: close });
  }
  return (
    <form
      className="entry flex items-center p-1"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <input
        autoFocus
        aria-label="section name"
        placeholder="name"
        className="field flex-1 px-2"
        value={name}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setName(e.target.value)}
        disabled={pending}
      />
      <button
        className="action icon text-primary"
        aria-label="save section"
        disabled={!title || pending}
      >
        <Check size={17} />
      </button>
      <button type="button" className="action icon" aria-label="cancel" onClick={close}>
        <X size={17} />
      </button>
    </form>
  );
}

type Action = { id: string; kind: "menu" | "rename" | "delete" } | { kind: "add"; id?: never };

function Manager({ sections, selected, compact, onSelect }: SectionsProps) {
  const [action, setAction] = useState<Action>();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const reorder = useReorderSections();
  const remove = useDeleteSection();
  function close() {
    setAction(undefined);
    trigger.current?.focus();
  }
  function move(index: number, offset: number) {
    const custom = sections.slice(1).map((s) => s._id);
    reorder.mutate(arrayMove(custom, index - 1, index - 1 + offset), { onError: reportError });
    close();
  }
  function deleteSection(id: string) {
    remove.mutate(id, {
      onError: reportError,
      onSuccess: () => {
        close();
        if (selected === id) onSelect(DEFAULT_SECTION);
      },
    });
  }

  return (
    <div
      className="scroll"
      onKeyDown={(e) => {
        if (e.key === "Escape" && action) {
          e.stopPropagation();
          e.preventDefault();
          close();
        }
      }}
    >
      <div className="line">
        <button
          className="action w-full justify-start"
          aria-expanded={action?.kind === "add"}
          onClick={(event) => {
            trigger.current = event.currentTarget;
            if (action?.kind === "add") close();
            else setAction({ kind: "add" });
          }}
        >
          <Plus size={16} />
          add section
        </button>
      </div>
      {action?.kind === "add" && <SectionName close={close} />}
      {sections.map((section, index) => {
        const { _id: id, title } = section;
        const active = action?.id === id;
        return (
          <div key={id} className="entry">
            <div className="row flex items-center" data-selected={id === selected}>
              <SectionButton
                section={section}
                selected={selected}
                compact={compact}
                onSelect={(id) => {
                  setAction(undefined);
                  onSelect(id);
                }}
              />
              <button
                className="action icon"
                aria-label={`actions for ${title}`}
                aria-expanded={active}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  if (active) close();
                  else setAction({ id, kind: "menu" });
                }}
              >
                <Ellipsis size={17} />
              </button>
            </div>
            {active && action.kind === "menu" && (
              <div className="entry bg-secondary flex flex-col p-1 [&>button]:justify-start">
                <button className="action" onClick={() => setAction({ id, kind: "rename" })}>
                  <Pencil size={15} />
                  rename
                </button>
                {index > 1 && (
                  <button className="action" onClick={() => move(index, -1)}>
                    <ArrowUp size={15} />
                    move up
                  </button>
                )}
                {index > 0 && index < sections.length - 1 && (
                  <button className="action" onClick={() => move(index, 1)}>
                    <ArrowDown size={15} />
                    move down
                  </button>
                )}
                {id !== DEFAULT_SECTION && (
                  <button
                    className="action text-destructive"
                    onClick={() => setAction({ id, kind: "delete" })}
                  >
                    <Trash2 size={15} />
                    delete
                  </button>
                )}
              </div>
            )}
            {active && action.kind === "rename" && <SectionName section={section} close={close} />}
            {active && action.kind === "delete" && (
              <div
                className="entry bg-secondary px-3 pt-2 pb-1"
                role="group"
                aria-label="delete section"
              >
                <p className="text-sm [overflow-wrap:anywhere]">
                  delete {title}? its notes move to the default section.
                </p>
                <div className="flex flex-wrap justify-end">
                  <button autoFocus className="action" onClick={close}>
                    cancel
                  </button>
                  <button
                    className="action text-destructive"
                    disabled={remove.isPending}
                    onClick={() => deleteSection(id)}
                  >
                    delete
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Sections(props: SectionsProps) {
  const [open, setOpen] = useState(false);
  if (!props.compact)
    return (
      <Pane title="sections" className="w-[clamp(190px,16vw,240px)] flex-none">
        <Manager {...props} />
      </Pane>
    );
  return (
    <div className="flex min-w-0 shrink-0 items-center border-b">
      <div className="flex min-w-0 flex-1 [scrollbar-width:none] overflow-x-auto overscroll-contain">
        {props.sections.map((section) => (
          <SectionButton key={section._id} section={section} strip {...props} />
        ))}
      </div>
      <button
        className="action icon min-h-11 min-w-11 rounded-none border-l"
        aria-label="manage sections"
        onClick={() => setOpen(true)}
      >
        <ListFilter size={18} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sheet flex max-w-sm flex-col gap-2 px-3">
          <DialogTitle className="px-2">sections</DialogTitle>
          <Manager
            {...props}
            onSelect={(id) => {
              props.onSelect(id);
              setOpen(false);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
