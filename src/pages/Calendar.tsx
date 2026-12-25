import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Bell, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useCalendarNotes,
  useCreateCalendarNote,
  useDeleteCalendarNote,
  type CalendarNote,
} from "@/api/calendarNotes";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Markdown } from "@/components/ui/markdown";
import { Switch } from "@/components/ui/switch";
import { useToday } from "@/hooks/useClock";
import { usePush } from "@/hooks/usePush";
import { useRowMotion } from "@/hooks/useRowMotion";
import { useUndoDelete } from "@/hooks/useUndoDelete";
import { dateKey, fromDateKey } from "@/lib/dates";
import { reportError } from "@/lib/interface";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const REPEATS: Record<string, string> = {
  once: "once",
  "5m": "every 5 minutes",
  "15m": "every 15 minutes",
  "30m": "every 30 minutes",
  "1h": "every hour",
  "1d": "every day",
};
const ARROWS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/** The full weeks that hold the month of a day. */
function weeksOf(day: string) {
  const [year, month] = day.split("-").map(Number);
  const offset = new Date(year, month - 1, 1).getDay();
  const length = new Date(year, month, 0).getDate();
  return Array.from({ length: Math.ceil((offset + length) / 7) }, (_, week) =>
    WEEKDAYS.map((_, weekday) =>
      dateKey(new Date(year, month - 1, 1 - offset + week * 7 + weekday))
    )
  );
}

function moved(day: string, by: { days?: number; months?: number }) {
  const date = fromDateKey(day);
  if (by.months) date.setMonth(date.getMonth() + by.months, 1);
  if (by.days) date.setDate(date.getDate() + by.days);
  return dateKey(date);
}

const longDate = (day: string) =>
  fromDateKey(day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

interface MonthProps {
  day: string;
  today: string;
  notes: Map<string, CalendarNote[]>;
  onSelect: (day: string) => void;
}

function Month({ day, today, notes, onSelect }: MonthProps) {
  const grid = useRef<HTMLDivElement>(null);
  const byKey = useRef(false);
  useEffect(() => {
    if (byKey.current) grid.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus();
    byKey.current = false;
  }, [day]);

  function onKeyDown(event: KeyboardEvent) {
    const days = ARROWS[event.key];
    if (!days) return;
    event.preventDefault();
    byKey.current = true;
    onSelect(moved(day, { days }));
  }

  return (
    <div
      ref={grid}
      role="grid"
      aria-label={day.slice(0, 7)}
      className="flex min-h-0 flex-1 flex-col p-1.5 md:p-3"
      onKeyDown={onKeyDown}
    >
      <div role="row" className="muted grid grid-cols-7 pb-1 text-center text-xs">
        {WEEKDAYS.map((name) => (
          <span key={name} role="columnheader">
            {name}
          </span>
        ))}
      </div>
      {weeksOf(day).map((week, index) => (
        <div role="row" key={index} className="grid min-h-0 flex-1 grid-cols-7 border-t">
          {week.map((date) => {
            const found = notes.get(date) ?? [];
            const selected = date === day;
            return (
              <div role="gridcell" key={date} aria-selected={selected} className="grid min-h-0">
                <button
                  tabIndex={selected ? 0 : -1}
                  aria-current={date === today ? "date" : undefined}
                  aria-label={`${longDate(date)}, ${found.length} ${found.length === 1 ? "note" : "notes"}`}
                  className={cn(
                    "flex min-h-11 min-w-0 flex-col items-center gap-1 rounded-md pt-1.5 lg:items-stretch lg:overflow-hidden lg:px-2 lg:text-left",
                    date.slice(0, 7) !== day.slice(0, 7) && "muted opacity-60",
                    date === today && "text-primary font-bold",
                    selected
                      ? "bg-primary text-primary-foreground md:bg-accent md:text-foreground md:outline-primary md:outline md:-outline-offset-1"
                      : "hover:bg-secondary"
                  )}
                  onClick={() => onSelect(date)}
                >
                  <span className="leading-none tabular-nums">{Number(date.slice(8))}</span>
                  {found.length > 0 && (
                    <span
                      className={cn(
                        "flex items-center gap-1 text-[11px] leading-none lg:hidden",
                        selected ? "md:text-primary" : "text-primary"
                      )}
                    >
                      <span className="size-1.5 rounded-full bg-current" />
                      {found.length > 1 && found.length}
                    </span>
                  )}
                  {/* With enough room the notes themselves. What does not fit is cut off. */}
                  <span className="hidden min-h-0 flex-1 flex-col gap-px overflow-hidden font-normal lg:flex">
                    {found.map(({ _id, title }) => (
                      <span key={_id} className="text-primary shrink-0 truncate text-xs">
                        {title}
                      </span>
                    ))}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function reminderText({ reminderAt, isWholeDay, reminderInterval, reminderSent }: CalendarNote) {
  const date = new Date(reminderAt!);
  const day = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const time = isWholeDay
    ? "whole day"
    : date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const repeats = reminderInterval && reminderInterval !== "once";
  const state = repeats ? REPEATS[reminderInterval] : reminderSent && "sent";
  return [`${day}, ${time}`, state].filter(Boolean).join(" · ");
}

function DayNote({ note, remove }: { note: CalendarNote; remove: () => void }) {
  return (
    <article
      data-row={note._id}
      data-version={JSON.stringify([note.title, note.body, note.reminderAt, note.reminderSent])}
      className="row entry border-b py-2 pr-1 pl-4"
    >
      <div className="flex items-start gap-1">
        <h3 className="min-w-0 flex-1 pt-2 leading-snug font-semibold [overflow-wrap:anywhere]">
          {note.title}
        </h3>
        <button
          className="action icon hover:text-destructive"
          aria-label={`delete ${note.title}`}
          onClick={remove}
        >
          <Trash2 size={15} />
        </button>
      </div>
      {note.body && <Markdown className="muted pr-3 text-[13px]">{note.body}</Markdown>}
      {note.reminderAt && (
        <p className="text-primary mt-1.5 mb-1 flex items-center gap-2 text-xs">
          <Bell size={13} />
          {reminderText(note)}
        </p>
      )}
    </article>
  );
}

function PushHint() {
  const { state, change, isPending } = usePush();
  if (!state || state === "on") return null;
  return (
    <p className="text-pending flex flex-wrap items-center justify-between gap-2 text-xs">
      {state === "off"
        ? "this device does not get reminders yet"
        : state === "blocked"
          ? "notifications are blocked in the browser settings"
          : "this browser cannot show reminders"}
      {state === "off" && (
        <button
          type="button"
          className="action underline"
          disabled={isPending}
          onClick={() => change(true)}
        >
          turn on
        </button>
      )}
    </p>
  );
}

function NoteForm({ day, onDone }: { day: string; onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [remind, setRemind] = useState(false);
  const [date, setDate] = useState(day);
  const [time, setTime] = useState("12:00");
  const [wholeDay, setWholeDay] = useState(false);
  const [repeat, setRepeat] = useState("once");
  const create = useCreateCalendarNote();

  function submit(event: FormEvent) {
    event.preventDefault();
    const at = new Date(`${date}T${wholeDay ? "09:00" : time}`);
    create.mutate(
      {
        title: title.trim(),
        body: body.trim(),
        date: day,
        reminderAt: remind ? at.toISOString() : null,
        reminderInterval: remind ? repeat : "once",
        isWholeDay: remind && wholeDay,
      },
      {
        onError: reportError,
        onSuccess: () => {
          toast.success("calendar note added");
          onDone();
        },
      }
    );
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <input
        autoFocus
        required
        aria-label="title"
        placeholder="title"
        className="field"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <textarea
        aria-label="text"
        placeholder="text, optional"
        rows={3}
        className="field resize-y"
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <label className="flex min-h-10 items-center justify-between gap-3">
        remind me
        <Switch checked={remind} onCheckedChange={setRemind} />
      </label>
      {remind && (
        <div className="entry flex flex-col gap-3 border-l-2 pl-3">
          <div className="flex gap-2">
            <input
              type="date"
              required
              aria-label="reminder date"
              className="field flex-1"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
            {!wholeDay && (
              <input
                type="time"
                required
                aria-label="reminder time"
                className="field w-32 shrink-0"
                value={time}
                onChange={(event) => setTime(event.target.value)}
              />
            )}
          </div>
          <label className="flex min-h-10 items-center justify-between gap-3">
            <span>
              whole day <span className="muted text-xs">reminds at 9:00 AM</span>
            </span>
            <Switch checked={wholeDay} onCheckedChange={setWholeDay} />
          </label>
          <select
            aria-label="repeat"
            className="field"
            value={repeat}
            onChange={(event) => setRepeat(event.target.value)}
          >
            {Object.entries(REPEATS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <PushHint />
        </div>
      )}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="action px-3" onClick={onDone}>
          cancel
        </button>
        <Button disabled={!title.trim() || create.isPending}>
          {create.isPending ? "adding…" : "add"}
        </Button>
      </div>
    </form>
  );
}

const NO_NOTES: CalendarNote[] = [];

export default function Calendar() {
  const query = useCalendarNotes();
  const { hidden, remove } = useUndoDelete(
    "calendar note deleted",
    useDeleteCalendarNote().mutateAsync
  );
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const chosen = params.get("d") ?? "";
  const day = /^\d{4}-\d\d-\d\d$/.test(chosen) ? chosen : today;
  const [adding, setAdding] = useState(false);
  const notes = useMemo(() => {
    const days = new Map<string, CalendarNote[]>();
    for (const note of query.data ?? NO_NOTES) {
      if (!hidden.has(note._id)) days.set(note.date, [...(days.get(note.date) ?? []), note]);
    }
    return days;
  }, [query.data, hidden]);
  const list = notes.get(day) ?? NO_NOTES;
  const rows = useRowMotion(list);

  const select = (d: string) => setParams({ d }, { replace: true });
  const changeMonth = (months: number) => {
    const first = moved(day, { months });
    select(first.slice(0, 7) === today.slice(0, 7) ? today : first);
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 md:flex-row">
      <Pane title="calendar" main className="flex-none md:flex-1">
        <div className="line pl-4">
          <h3 aria-live="polite" className="flex-1 truncate font-semibold">
            {fromDateKey(day).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </h3>
          <button className="action" disabled={day === today} onClick={() => select(today)}>
            today
          </button>
          <button className="action icon" aria-label="last month" onClick={() => changeMonth(-1)}>
            <ChevronLeft size={18} />
          </button>
          <button className="action icon" aria-label="next month" onClick={() => changeMonth(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
        <QueryStatus query={query} label="calendar" />
        <Month day={day} today={today} notes={notes} onSelect={select} />
      </Pane>
      <Pane title="day" className="md:w-[clamp(280px,30vw,440px)] md:flex-none">
        <div className="line pr-1 pl-4">
          <h3 className="min-w-0 flex-1 truncate font-semibold">{longDate(day)}</h3>
          <button
            className="action icon text-primary"
            aria-label="add a note to this day"
            onClick={() => setAdding(true)}
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="scroll relative" ref={rows}>
          {list.map((note) => (
            <DayNote key={note._id} note={note} remove={() => remove(note._id)} />
          ))}
          {query.data && !list.length && <div className="empty">nothing on this day</div>}
        </div>
      </Pane>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sheet max-w-md overflow-y-auto">
          <DialogTitle>{longDate(day)}</DialogTitle>
          <NoteForm day={day} onDone={() => setAdding(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
