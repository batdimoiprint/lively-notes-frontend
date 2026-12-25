import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Code, Copy, Download, NotebookPen, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  importLocalEntries,
  useCreateEdenEntry,
  useDeleteEdenEntry,
  useEdenEntries,
  useUpdateEdenEntry,
  type EdenEntry,
  type EdenFields,
} from "@/api/eden";
import AddButton from "@/components/AddButton";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import SearchLine from "@/components/SearchLine";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useRowMotion } from "@/hooks/useRowMotion";
import { useUndoDelete } from "@/hooks/useUndoDelete";
import { dateKey, fromDateKey } from "@/lib/dates";
import {
  edenMarkdown,
  edenTitle,
  hasBlocker,
  isDayTitle,
  matchesEntry,
  standupText,
} from "@/lib/eden";
import { reportError } from "@/lib/interface";
import { saveFile } from "@/lib/saveFile";
import { cn } from "@/lib/utils";

const NO_ENTRIES: EdenEntry[] = [];
const BULLETS = "• \n• ";

const shortDate = (date: string) =>
  fromDateKey(date).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

function EntryRow({
  entry,
  selected,
  onOpen,
}: {
  entry: EdenEntry;
  selected: boolean;
  onOpen: () => void;
}) {
  return (
    <div
      data-row={entry._id}
      data-version={entry.updatedAt}
      data-selected={selected}
      className="row entry border-b"
    >
      <button
        data-list-item
        aria-current={selected ? "true" : undefined}
        className="w-full px-4 py-3 text-left"
        onClick={onOpen}
      >
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 truncate font-semibold">{entry.title}</span>
          {hasBlocker(entry) && <span className="text-warning text-xs">blocker</span>}
          <time className="muted text-xs" dateTime={entry.date}>
            {shortDate(entry.date)}
          </time>
        </span>
        <span className="muted mt-1 line-clamp-2 text-[13px]">
          {entry.whatIWillDoToday || entry.whatIdidLastWorkday}
        </span>
      </button>
    </div>
  );
}

/** Plain text with links that can be opened. */
function LinkedText({ children }: { children: string }) {
  return children.split(/(https?:\/\/\S*[^\s.,;:!?)\]}"'])/).map((part, index) =>
    index % 2 ? (
      <a
        key={index}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline underline-offset-2"
      >
        {part}
      </a>
    ) : (
      part
    )
  );
}

function Part({ title, warn, children }: { title: string; warn?: boolean; children: string }) {
  return (
    <section>
      <h3 className={cn("mb-1 font-semibold", warn ? "text-warning" : "text-primary")}>{title}</h3>
      <p className="border-l-2 pl-3 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {children ? <LinkedText>{children}</LinkedText> : <span className="muted">none</span>}
      </p>
    </section>
  );
}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      data-back
      className="action icon"
      aria-label="back to the notebook"
      onClick={onClick}
    >
      <ArrowLeft size={18} />
    </button>
  );
}

function Entry({
  entry,
  onBack,
  onEdit,
  onDelete,
}: {
  entry: EdenEntry;
  onBack?: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [raw, setRaw] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(standupText(entry));
      toast.success("standup copied");
    } catch {
      toast.error("this browser did not allow copying");
    }
  }

  return (
    <>
      <div className={cn("line pr-1", !onBack && "pl-4")}>
        {onBack && <Back onClick={onBack} />}
        <h3 className="min-w-0 flex-1 truncate font-semibold">{entry.title}</h3>
        <button className="action text-primary" onClick={copy}>
          <Copy size={16} />
          <span className="max-md:sr-only">copy standup</span>
        </button>
        <button className="action icon" aria-label="edit entry" onClick={onEdit}>
          <Pencil size={16} />
        </button>
        <button
          className="action icon"
          aria-label="plain text"
          aria-pressed={raw}
          onClick={() => setRaw(!raw)}
        >
          <Code size={16} />
        </button>
        <button
          className="action icon hover:text-destructive"
          aria-label="delete entry"
          onClick={onDelete}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="scroll px-4 py-4 md:px-6" tabIndex={0} aria-label={entry.title}>
        <div className="entry flex max-w-[84ch] flex-col gap-5">
          <time className="muted text-xs" dateTime={entry.date}>
            {fromDateKey(entry.date).toLocaleDateString("en-US", { dateStyle: "full" })}
          </time>
          {raw ? (
            <pre className="[overflow-wrap:anywhere] whitespace-pre-wrap">
              {entry.rawContent ?? standupText(entry)}
            </pre>
          ) : (
            <>
              <Part title="what I did last workday">{entry.whatIdidLastWorkday}</Part>
              <Part title="what I will do today">{entry.whatIWillDoToday}</Part>
              <Part title="blockers, urgent and other concerns" warn={hasBlocker(entry)}>
                {entry.blockers}
              </Part>
              {entry.notes && <Part title="notes">{entry.notes}</Part>}
            </>
          )}
        </div>
      </div>
    </>
  );
}

const newFields = (): EdenFields => ({
  title: edenTitle(dateKey()),
  date: dateKey(),
  whatIdidLastWorkday: "",
  whatIWillDoToday: "",
  blockers: "None",
  notes: "",
});

type Draft = Partial<EdenFields>;

const changesOf = (saved: EdenFields, fields: EdenFields): Draft =>
  Object.fromEntries(
    Object.entries(fields).filter(([name, value]) => saved[name as keyof EdenFields] !== value)
  );

const draftKey = (id = "new") => `eden-draft:${id}`;
const readDraft = (id?: string): Draft => JSON.parse(localStorage.getItem(draftKey(id)) ?? "{}");
function storeDraft(id: string | undefined, draft: Draft) {
  if (Object.keys(draft).length) localStorage.setItem(draftKey(id), JSON.stringify(draft));
  else localStorage.removeItem(draftKey(id));
}

/**
 * What was typed stays on this device until it is saved or discarded. For an
 * existing entry only the changed fields are kept, so saving them leaves alone
 * what another device wrote in the other ones.
 */
function useDraft(entry?: EdenEntry) {
  const [blank] = useState(newFields);
  const [draft, setDraft] = useState(() => readDraft(entry?._id));
  const saved: EdenFields = entry ?? blank;
  const fields: EdenFields = { ...saved, ...draft };
  const changed = Object.keys(changesOf(saved, fields)).length > 0;

  function change(next: Draft) {
    setDraft(next);
    storeDraft(entry?._id, next);
  }

  return {
    fields,
    changed,
    set: (more: Draft) => change(entry ? { ...draft, ...more } : { ...fields, ...more }),
    forget: () => storeDraft(entry?._id, {}),
    discard() {
      change({});
      toast("draft discarded", { action: { label: "undo", onClick: () => change(draft) } });
    },
  };
}

interface FormProps {
  /** Missing for a new entry. */
  entry?: EdenEntry;
  onDone: (id?: string) => void;
}

function EntryForm({ entry, onDone }: FormProps) {
  const { fields, changed, set, forget, discard } = useDraft(entry);
  const create = useCreateEdenEntry();
  const update = useUpdateEdenEntry();
  // Saving the same new entry twice stores it once.
  const [id] = useState(() => entry?._id ?? crypto.randomUUID());
  const pending = create.isPending || update.isPending;
  const ready = !!(fields.whatIdidLastWorkday.trim() || fields.whatIWillDoToday.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || pending) return;
    const data = {
      ...fields,
      title: fields.title.trim() || edenTitle(fields.date),
      blockers: fields.blockers.trim() || "None",
    };
    try {
      if (entry) await update.mutateAsync({ _id: id, ...changesOf(entry, data) });
      else await create.mutateAsync({ _id: id, ...data });
      forget();
      toast.success("entry saved");
      onDone(id);
    } catch (error) {
      reportError(error);
    }
  }

  const area = (name: "whatIdidLastWorkday" | "whatIWillDoToday" | "blockers" | "notes") => ({
    id: name,
    className: "field field-sizing-content resize-y",
    value: fields[name],
    onChange: (event: { target: { value: string } }) => set({ [name]: event.target.value }),
  });
  const label = (name: string, text: string, hint?: ReactNode) => (
    <label htmlFor={name} className="text-primary flex justify-between gap-2 font-semibold">
      {text}
      {hint}
    </label>
  );

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.ctrlKey || event.metaKey))
          event.currentTarget.requestSubmit();
      }}
    >
      <div className="line pr-2">
        <Back onClick={() => onDone(entry?._id)} />
        <h3 className="min-w-0 flex-1 truncate font-semibold">
          {entry ? "edit entry" : "new entry"}
        </h3>
        {changed && (
          <button type="button" className="action" onClick={discard}>
            discard
          </button>
        )}
        <button
          type="button"
          className="action"
          onClick={() =>
            set({
              whatIdidLastWorkday: fields.whatIdidLastWorkday || BULLETS,
              whatIWillDoToday: fields.whatIWillDoToday || BULLETS,
            })
          }
        >
          bullets
        </button>
        <Button disabled={!ready || pending}>{pending ? "saving…" : "save"}</Button>
      </div>
      <div className="scroll px-4 py-4 md:px-6">
        <div className="flex max-w-[84ch] flex-col gap-2">
          <div className="mb-2 flex flex-wrap gap-2">
            <input
              type="date"
              required
              aria-label="date"
              className="field w-44 flex-none"
              value={fields.date}
              onChange={({ target: { value } }) =>
                set({
                  date: value,
                  ...(value && isDayTitle(fields.title) && { title: edenTitle(value) }),
                })
              }
            />
            <input
              aria-label="title"
              className="field w-auto flex-1"
              placeholder={fields.date && edenTitle(fields.date)}
              value={fields.title}
              onChange={(event) => set({ title: event.target.value })}
            />
          </div>
          {label("whatIdidLastWorkday", "what I did last workday")}
          <textarea rows={5} {...area("whatIdidLastWorkday")} />
          {label("whatIWillDoToday", "what I will do today")}
          <textarea rows={5} {...area("whatIWillDoToday")} />
          {label("blockers", "blockers, urgent and other concerns")}
          <textarea rows={2} placeholder="None" {...area("blockers")} />
          {label("notes", "notes", <span className="muted font-normal">optional</span>)}
          <textarea rows={2} placeholder="links, context, reminders" {...area("notes")} />
        </div>
      </div>
    </form>
  );
}

export default function Eden() {
  const { id, mode } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const phone = !useMediaQuery("(min-width:768px)");
  const query = useEdenEntries();
  const { hidden, remove } = useUndoDelete("entry deleted", useDeleteEdenEntry().mutateAsync);
  const [search, setSearch] = useState("");

  useEffect(() => {
    importLocalEntries()
      .then((count) => count && toast.success(`${count} entries moved from this browser`))
      .catch(reportError);
  }, []);

  const entries = useMemo(
    () => (query.data ?? NO_ENTRIES).filter(({ _id }) => !hidden.has(_id)),
    [query.data, hidden]
  );
  const found = useMemo(
    () => entries.filter((entry) => matchesEntry(entry, search)),
    [entries, search]
  );
  const rows = useRowMotion(found);
  // With room for both panes, the newest entry is open from the start.
  const shown = id ? entries.find(({ _id }) => _id === id) : phone ? undefined : entries[0];
  const writing = id === "new" || mode === "edit";

  const open = (path: string) => navigate(`/eden/${path}`, { state: { fromList: !id } });
  // Goes back when there is a page of the app to go back to.
  const close = (to: string) => (state?.fromList ? navigate(-1) : navigate(to, { replace: true }));

  return (
    <>
      <Pane
        title="eden"
        main={!id}
        className={phone && id ? "hidden" : "md:w-[clamp(280px,28vw,420px)] md:flex-none"}
      >
        <SearchLine
          label="search entries"
          placeholder="search entries"
          value={search}
          onChange={setSearch}
          onEnter={() => found[0] && open(found[0]._id)}
        >
          <button
            className="action icon"
            aria-label="export as Markdown"
            title="export as Markdown"
            disabled={!entries.length}
            onClick={() =>
              saveFile(
                new Blob([edenMarkdown(entries)], { type: "text/markdown" }),
                `EDEN-Notebook-${dateKey()}.md`
              )
            }
          >
            <Download size={16} />
          </button>
        </SearchLine>
        <QueryStatus query={query} label="entries" />
        <div className="scroll relative pb-20 md:pb-0" ref={rows}>
          {found.map((entry) => (
            <EntryRow
              key={entry._id}
              entry={entry}
              selected={entry._id === shown?._id && id !== "new"}
              onOpen={() => open(entry._id)}
            />
          ))}
          {query.data && !found.length && (
            <div className="empty">{search.trim() ? "no matches" : "no entries yet"}</div>
          )}
        </div>
        <AddButton label="new entry" onClick={() => open("new")} />
      </Pane>
      {(!phone || id) && (
        <Pane title={writing ? "write" : "entry"} main={!!id}>
          {writing && (id === "new" || shown) ? (
            <EntryForm
              key={id}
              entry={shown}
              onDone={(saved) => {
                if (mode) close(`/eden/${id}`);
                else if (saved) navigate(`/eden/${saved}`, { replace: true, state });
                else close("/eden");
              }}
            />
          ) : shown ? (
            <Entry
              key={shown._id}
              entry={shown}
              onBack={phone ? () => close("/eden") : undefined}
              onEdit={() => navigate(`/eden/${shown._id}/edit`, { state: { fromList: true } })}
              onDelete={() => {
                remove(shown._id);
                if (id) close("/eden");
              }}
            />
          ) : (
            <div className="muted flex flex-1 flex-col items-center justify-center gap-3">
              <NotebookPen size={28} strokeWidth={1.4} />
              {query.data && id ? "entry not found" : "select an entry"}
            </div>
          )}
        </Pane>
      )}
    </>
  );
}
