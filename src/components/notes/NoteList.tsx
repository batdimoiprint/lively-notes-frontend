import { memo, useState } from "react";
import { GripVertical } from "lucide-react";
import { useSortable, SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { sectionOf } from "@/api/notes";
import type { Section } from "@/api/sections";
import type { Note } from "@/types/tasktypes";
import { openCapture } from "@/lib/interface";
import { previewText, unescapeMarkdown } from "@/lib/markdownEditorExtensions";
import { useRowMotion } from "@/hooks/useRowMotion";
import AddButton from "@/components/AddButton";
import SearchLine from "@/components/SearchLine";
import Waiting from "@/components/Waiting";

function Match({ text, query }: { text: string; query: string }) {
  const i = query ? text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase()) : -1;
  if (i < 0) return text;
  return (
    <>
      {i > 20 ? "…" : ""}
      {text.slice(Math.max(i - 20, 0), i)}
      <mark className="bg-primary/20 text-primary">{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

type RowProps = {
  note: Note;
  active: boolean;
  query: string;
  section?: string;
  onOpen: (note: Note) => void;
};

const NoteRow = memo(function NoteRow({ note, active, query, section, onOpen }: RowProps) {
  const draggable = !query && !note.sync;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: note._id,
    disabled: !draggable,
    transition: { duration: 160, easing: "ease-out" },
  });
  const preview = previewText(note.body ?? "");
  const content = (
    <>
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 truncate font-semibold">
          <Match query={query} text={unescapeMarkdown(note.title || "untitled")} />
        </span>
        {section && <span className="muted max-w-[42%] truncate text-xs">{section}</span>}
      </span>
      <span className="muted mt-1 block truncate text-[13px]">
        <Match query={query} text={preview || "empty note"} />
      </span>
    </>
  );
  return (
    <div
      ref={setNodeRef}
      data-row={note._id}
      data-version={note.revision ?? 0}
      data-selected={active}
      className={"row entry flex items-stretch border-b " + (isDragging ? "bg-secondary z-10" : "")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {note.sync ? (
        <div className="min-w-0 flex-1 px-4 py-3">
          {content}
          <Waiting id={note._id} state={note.sync} />
        </div>
      ) : (
        <button
          className="min-w-0 flex-1 py-3 pr-2 pl-4 text-left"
          data-list-item
          aria-current={active ? "true" : undefined}
          title={note.title}
          onClick={() => onOpen(note)}
        >
          {content}
        </button>
      )}
      {draggable && (
        <button
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`reorder ${note.title}`}
          className="action icon cursor-grab touch-none self-stretch active:cursor-grabbing"
        >
          <GripVertical size={16} />
        </button>
      )}
    </div>
  );
});

type Props = {
  notes: Note[];
  sections: Section[];
  id?: string;
  query: string;
  change: (value: string) => void;
  onOpen: (note: Note) => void;
  ready: boolean;
};

export default function NoteList({ notes, sections, id, query, change, onOpen, ready }: Props) {
  const [expanded, setExpanded] = useState(false);
  const term = query.trim();
  const matches = term && !expanded ? notes.slice(0, 3) : notes;
  const ref = useRowMotion(matches);
  return (
    <>
      <SearchLine
        label="search notes"
        placeholder="search all notes"
        value={query}
        onChange={(value) => {
          change(value);
          setExpanded(false);
        }}
        onEnter={() => ref.current?.querySelector<HTMLButtonElement>("[data-list-item]")?.click()}
      >
        <kbd className="hidden px-2 md:inline">/</kbd>
      </SearchLine>
      {term && (
        <div className="line muted justify-between pl-4 text-xs">
          <span role="status">
            {notes.length} matching {notes.length === 1 ? "note" : "notes"}
          </span>
          {notes.length > 3 && (
            <button className="action text-primary" onClick={() => setExpanded(!expanded)}>
              {expanded ? "show top 3" : `view all ${notes.length}`}
            </button>
          )}
        </div>
      )}
      <div
        className="scroll relative pb-20 md:pb-0"
        ref={ref}
        aria-label={term ? "note search results" : "notes list"}
      >
        {ready && !notes.length && (
          <div className="empty">
            {term ? "no matches · try another search" : "use + to write your first note"}
          </div>
        )}
        <SortableContext
          items={matches.filter((n) => !n.sync && !term).map((n) => n._id)}
          strategy={verticalListSortingStrategy}
        >
          {matches.map((note) => (
            <NoteRow
              key={note._id}
              note={note}
              onOpen={onOpen}
              query={term}
              active={note._id === id}
              section={
                term ? sections.find((s) => s._id === sectionOf(note, sections))?.title : undefined
              }
            />
          ))}
        </SortableContext>
      </div>
      <AddButton label="new note" shortcut="alt+n" onClick={openCapture} />
    </>
  );
}
