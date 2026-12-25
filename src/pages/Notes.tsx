import TodoList from "@/components/home/Todo/TodoList";
import { useCallback, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { ArrowLeft, FilePenLine, PanelRightOpen, Plus } from "lucide-react";
import { matchNotes, sectionOf, useNotes, useMoveNote, useReorderNotes } from "@/api/notes";
import { useSections } from "@/api/sections";
import { notesPath, openCapture, reportError } from "@/lib/interface";
import { sectionsWithCounts } from "@/lib/sectionsUI";
import type { Note } from "@/types/tasktypes";
import { useMediaQuery } from "@/hooks/use-media-query";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import Waiting from "@/components/Waiting";
import NoteEditor from "@/components/notes/NoteEditor";
import NoteList from "@/components/notes/NoteList";
import Sections from "@/components/notes/Sections";

export default function Notes() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const compact = !useMediaQuery("(min-width:1024px)");
  const phone = !useMediaQuery("(min-width:768px)");
  const wide = useMediaQuery("(min-width:1440px)");
  const [sidebar, setSidebar] = useState(() => localStorage.getItem("notes-todos") !== "hidden");
  const notes = useNotes();
  const groups = useSections();
  const move = useMoveNote();
  const reorder = useReorderNotes();
  const sections = useMemo(
    () => sectionsWithCounts(groups.data, notes.data),
    [groups.data, notes.data]
  );
  const current = notes.data?.find((n) => n._id === id);
  const section =
    current && groups.data ? sectionOf(current, sections) : params.get("s") || "default";
  const query = params.get("q") || "";
  const filtered = useMemo(
    () => notes.data?.filter((n) => sectionOf(n, sections) === section) ?? [],
    [notes.data, sections, section]
  );
  const ordered = filtered.filter((n) => !n.sync).map((n) => n._id);
  const index = id ? ordered.indexOf(id) : -1;
  const visible = useMemo(
    () => (query.trim() ? matchNotes(notes.data ?? [], query) : filtered),
    [query, notes.data, filtered]
  );
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const onOpen = useCallback(
    (note: Note) => {
      const url = new URL(notesPath(sectionOf(note, sections), note._id), location.origin);
      if (query) url.searchParams.set("q", query);
      navigate(url.pathname + url.search, { state: { fromList: !id } });
    },
    [navigate, query, sections, id]
  );
  function change(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("q", value);
    else next.delete("q");
    setParams(next, { replace: true, state });
  }
  function select(s: string) {
    navigate(notesPath(s), { replace: !!history.state?.overlay });
  }
  function close() {
    if (state?.fromList) {
      navigate(-1);
      return;
    }
    const url = new URL(notesPath(section), location.origin);
    if (query) url.searchParams.set("q", query);
    navigate(url.pathname + url.search, { replace: true });
  }
  function moveTo(noteId: string, sectionId: string) {
    if (sectionId === section) return;
    move.mutate(
      { noteId, sectionId },
      {
        onError: reportError,
        onSuccess: () => navigate(notesPath(sectionId, noteId === id ? id : undefined)),
      }
    );
  }
  function sort(from: number, to: number) {
    if (from < 0 || to < 0 || from === to) return;
    reorder.mutate(arrayMove(ordered, from, to), { onError: reportError });
  }
  function drop({ active, over }: DragEndEvent) {
    if (!over) return;
    const target = String(over.id);
    if (target.startsWith("section-")) moveTo(String(active.id), target.slice(8));
    else sort(ordered.indexOf(String(active.id)), ordered.indexOf(target));
  }
  function toggleSidebar() {
    localStorage.setItem("notes-todos", sidebar ? "hidden" : "visible");
    setSidebar(!sidebar);
  }
  const sectionProps = { compact, sections, selected: section, onSelect: select };
  const aside = wide && sidebar;
  return (
    <>
      <DndContext
        sensors={sensors}
        collisionDetection={(args) => {
          const hit = pointerWithin(args).find((c) => String(c.id).startsWith("section-"));
          if (hit) return [hit];
          return closestCenter({
            ...args,
            droppableContainers: args.droppableContainers.filter(
              (c) => !String(c.id).startsWith("section-")
            ),
          });
        }}
        onDragEnd={drop}
      >
        {!compact && <Sections {...sectionProps} />}
        <Pane
          title="notes"
          main={!id}
          className={phone && id ? "hidden" : "md:w-[clamp(294px,25vw,378px)] md:flex-none"}
        >
          {compact && <Sections {...sectionProps} />}
          <QueryStatus query={groups} label="sections" />
          <QueryStatus query={notes} label="notes" />
          <NoteList
            notes={visible}
            sections={sections}
            query={query}
            change={change}
            onOpen={onOpen}
            id={id}
            ready={!!notes.data}
          />
        </Pane>
      </DndContext>
      {(!phone || id) && (
        <Pane title="editor" main={!!id}>
          {!id ? (
            <div className="muted relative flex flex-1 flex-col items-center justify-center gap-3 text-sm">
              {wide && !aside && (
                <button
                  aria-label="show todos"
                  className="action icon absolute top-0 right-2"
                  onClick={toggleSidebar}
                >
                  <PanelRightOpen size={17} />
                </button>
              )}
              <FilePenLine size={28} strokeWidth={1.4} />
              <p>select a note to edit</p>
              <button className="action text-primary" onClick={openCapture}>
                <Plus size={16} />
                new note
              </button>
            </div>
          ) : !current || current.sync ? (
            <div className="p-3">
              <button className="action" data-back onClick={close}>
                <ArrowLeft size={16} />
                back to notes
              </button>
              {current?.sync ? (
                <Waiting id={current._id} state={current.sync} />
              ) : (
                <>
                  <QueryStatus query={notes} label="notes" />
                  {notes.data && <div className="empty">note not found</div>}
                </>
              )}
            </div>
          ) : (
            <NoteEditor
              key={current._id}
              note={current}
              sidebar={sidebar}
              toggleSidebar={wide ? toggleSidebar : undefined}
              actions={{
                id: current._id,
                section,
                sections,
                close,
                move: (s) => moveTo(current._id, s),
                up: index > 0 ? () => sort(index, index - 1) : undefined,
                down:
                  index >= 0 && index < ordered.length - 1
                    ? () => sort(index, index + 1)
                    : undefined,
              }}
            />
          )}
        </Pane>
      )}
      {aside && <TodoList hide={toggleSidebar} />}
    </>
  );
}
