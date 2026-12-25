import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useCreateNote, useNotes } from "@/api/notes";
import { useSections } from "@/api/sections";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { CAPTURE, dateTitle, notesPath } from "@/lib/interface";
import { sectionsWithCounts } from "@/lib/sectionsUI";

const DRAFT = "quick-capture-draft";

/** On a desktop the app starts ready to write, unless it was opened at a note. */
function opensAtStart() {
  return (
    window.matchMedia?.("(min-width: 1024px) and (hover: hover)").matches &&
    window.location.pathname === "/notes" &&
    !window.location.search
  );
}

/** `section` is where new notes go unless another one is chosen. */
export default function QuickNote({ section }: { section: string }) {
  const [open, setOpen] = useState(opensAtStart);
  const [body, setBody] = useState(() => localStorage.getItem(DRAFT) ?? "");
  const [title, setTitle] = useState("");
  const [chosen, setChosen] = useState<string>();
  const createNote = useCreateNote();
  const notes = useNotes();
  const sections = sectionsWithCounts(useSections().data, notes.data);
  const target = sections.some((s) => s._id === chosen) ? chosen! : section;
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const ready = !!(title.trim() || body.trim());

  useEffect(() => {
    if (body) localStorage.setItem(DRAFT, body);
    else localStorage.removeItem(DRAFT);
  }, [body]);

  // The app shortcut opens /notes?new. Take it out, so a reload does not open this again.
  useEffect(() => {
    const params = new URLSearchParams(search);
    if (!params.has("new")) return;
    params.delete("new");
    navigate({ pathname, search: params.toString() }, { replace: true });
    setOpen(true);
  }, [navigate, pathname, search]);

  const isOpen = useRef(open);
  useEffect(() => {
    isOpen.current = open;
  }, [open]);
  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (event: KeyboardEvent) => {
      if (!(event.altKey || event.metaKey) || event.ctrlKey || event.code !== "KeyN") return;
      if (!isOpen.current && document.querySelector("[role=dialog]")) return;
      event.preventDefault();
      setOpen((open) => !open);
    };
    window.addEventListener(CAPTURE, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(CAPTURE, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  function save() {
    if (!ready) return;
    const id = createNote({ title: title.trim() || dateTitle(), body, sectionId: target });
    setBody("");
    setTitle("");
    setChosen(undefined);
    setOpen(false);
    toast.success("note saved", {
      action: { label: "open", onClick: () => navigate(notesPath(target, id)) },
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="sheet flex h-[min(560px,calc(var(--visible-height)-24px))] max-w-2xl flex-col gap-0 overflow-hidden p-0"
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.defaultPrevented)
            return;
          event.preventDefault();
          save();
        }}
      >
        <DialogTitle className="muted px-4 pt-4 pb-1 text-sm font-medium tracking-normal">
          quick note
        </DialogTitle>
        <input
          aria-label="note title"
          className="mx-3 mb-1 min-h-11 shrink-0 rounded-sm px-1 text-lg! font-semibold"
          placeholder={dateTitle()}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <MarkdownEditor
          autoFocus
          ariaLabel="note body"
          placeholder="write it down…"
          value={body}
          onChange={setBody}
          onSubmitShortcut={save}
        />
        <footer className="flex shrink-0 items-center gap-2 border-t p-2 md:px-3">
          <select
            aria-label="section"
            className="field w-auto max-w-[50%]"
            value={target}
            onChange={(event) => setChosen(event.target.value)}
          >
            {sections.map(({ _id, title }) => (
              <option key={_id} value={_id}>
                {title}
              </option>
            ))}
          </select>
          <kbd className="ml-auto hidden md:inline">ctrl+enter</kbd>
          <Button className="ml-auto md:ml-1" disabled={!ready} onClick={save}>
            save
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
