import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  FileCode2,
  PenLine,
  Eye,
  PanelRightClose,
  PanelRightOpen,
} from "lucide-react";
import { useNoteDraft } from "@/lib/noteDrafts";
import { needsSourceEditor } from "@/lib/markdownEditorExtensions";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { Markdown } from "@/components/ui/markdown";
import type { Note } from "@/types/tasktypes";
import NoteActions, { type NoteActionsProps } from "./NoteActions";

type Props = {
  note: Note;
  actions: NoteActionsProps;
  sidebar?: boolean;
  toggleSidebar?: () => void;
};
export default function NoteEditor({ note, actions, sidebar, toggleSidebar }: Props) {
  const { title, body, state, edit, save, keepMine, discard, theirs } = useNoteDraft(note);
  const [source, setSource] = useState(false);
  const [preview, setPreview] = useState(false);
  const forced = needsSourceEditor(body);
  const raw = source || forced;
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "s" &&
        !e.shiftKey &&
        !document.querySelector("[role=dialog]")
      ) {
        e.preventDefault();
        void save();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);
  return (
    <div className="entry flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="line justify-between gap-0 border-0">
        <button
          className="action icon"
          data-back
          aria-label="back to notes"
          onClick={actions.close}
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex min-w-0 flex-wrap items-center justify-end">
          {!preview && !forced && (
            <button
              aria-pressed={source}
              className="action text-xs"
              title={source ? "use rich text" : "edit markdown source"}
              onClick={() => setSource((v) => !v)}
            >
              {source ? <PenLine size={16} /> : <FileCode2 size={16} />}
              {source ? "rich text" : "source"}
            </button>
          )}
          <button
            className="action icon"
            title={preview ? "edit" : "preview"}
            aria-label={preview ? "edit" : "preview"}
            aria-pressed={preview}
            onClick={() => setPreview((v) => !v)}
          >
            {preview ? <PenLine size={16} /> : <Eye size={17} />}
          </button>
          {toggleSidebar && (
            <button
              className="action icon"
              onClick={toggleSidebar}
              aria-label={sidebar ? "hide todos" : "show todos"}
            >
              {sidebar ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}
            </button>
          )}
          <NoteActions {...actions} />
        </div>
      </div>
      {state === "conflict" && (
        <div
          className="bg-pending/10 text-pending flex shrink-0 flex-wrap items-center gap-x-2 px-3 py-1 text-xs"
          role="alert"
        >
          <span className="mr-auto">changed on another device</span>
          <button className="action text-foreground underline" onClick={keepMine}>
            keep mine
          </button>
          <button
            className="action text-foreground underline"
            title={theirs?.title}
            onClick={discard}
          >
            load theirs
          </button>
        </div>
      )}
      {forced && !preview && (
        <div className="muted px-4 py-2 text-xs">source mode preserves unsupported markdown</div>
      )}
      <textarea
        className="mx-3 mb-2 [field-sizing:content] max-h-[18dvh] shrink-0 resize-none rounded-sm px-1 py-1 text-xl! leading-snug font-semibold md:mx-5 md:text-2xl!"
        aria-label="note title"
        placeholder="untitled"
        rows={1}
        readOnly={preview}
        value={title}
        onChange={(e) => edit({ title: e.target.value.replace(/[\r\n]+/g, " ") })}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            document.querySelector<HTMLElement>('[aria-label="note body"]')?.focus();
          }
        }}
      />
      {preview ? (
        <Markdown className="scroll px-4 py-3 text-[15px] md:px-6">{body}</Markdown>
      ) : raw ? (
        <textarea
          className="scroll resize-none border-t px-4 py-3 leading-7 md:px-6"
          spellCheck={false}
          aria-label="note body"
          value={body}
          placeholder="write markdown…"
          onChange={(e) => edit({ body: e.target.value })}
        />
      ) : (
        <MarkdownEditor
          value={body}
          onChange={(body) => edit({ body })}
          ariaLabel="note body"
          placeholder="start writing…"
        />
      )}
      <footer className="muted flex min-h-9 shrink-0 items-center gap-2 border-t px-3 text-xs">
        <span className="mr-auto truncate">
          {preview ? "preview" : raw ? "markdown" : "rich text"}
        </span>
        <span
          role="status"
          className={
            state === "failed"
              ? "text-destructive"
              : state === "offline"
                ? "text-warning"
                : state !== "saved"
                  ? "text-pending"
                  : ""
          }
        >
          <span key={state} className="entry flex items-center gap-1.5">
            {state === "saved" && <Check size={14} className="text-primary" />}
            {state}
          </span>
        </span>
        {(state === "failed" || state === "offline") && (
          <button className="action underline" onClick={() => void save()}>
            retry
          </button>
        )}
      </footer>
    </div>
  );
}
