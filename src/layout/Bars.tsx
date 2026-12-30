import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeftRight,
  BookOpen,
  BriefcaseBusiness,
  CalendarDays,
  CheckSquare,
  Download,
  Ellipsis,
  Files,
  FolderTree,
  Images,
  Settings2,
  SquareTerminal,
  Timer,
  RefreshCcw,
} from "lucide-react";
import { useMutationState } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useConnection } from "@/lib/realtime";
import { isUnsentCreate } from "@/lib/offlineQueue";
import { useInstall, useUpdateReady } from "@/lib/pwa";
import { usePreferences } from "@/lib/preferences";
import { useFocusTimer } from "@/lib/focusTimer";
import { clockTime, views } from "@/lib/interface";
import { useClock } from "@/hooks/useClock";
import { useSections } from "@/api/sections";

const icons = [
  Files,
  CheckSquare,
  CalendarDays,
  BriefcaseBusiness,
  FolderTree,
  Images,
  BookOpen,
  Timer,
  Settings2,
];

function Signal() {
  const status = useConnection((s) => s.status);
  return (
    <span role="status" className="signal" data-status={status}>
      {status}
    </span>
  );
}

function FocusStatus() {
  const { running, secondsLeft, mode } = useFocusTimer();
  return running ? (
    <Link to="/focus" title={mode} className="text-primary">
      <Timer size={15} />
      {clockTime(secondsLeft)}
    </Link>
  ) : null;
}

function Time() {
  const now = useClock();
  return (
    <time>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}</time>
  );
}

function Update() {
  return useUpdateReady() ? (
    <button
      className="text-primary action"
      title="reload to update"
      aria-label="reload to update"
      onClick={() => location.reload()}
    >
      <RefreshCcw size={16} />
      <span className="hidden xl:inline">update</span>
    </button>
  ) : null;
}

/** Only the wallpaper of two monitors shows this, see shell.css. */
function ScreenSwitch() {
  const switchScreen = usePreferences((s) => s.switchScreen);
  return (
    <button
      className="screen-switch action"
      aria-label="move to the other screen"
      title="move to the other screen"
      onClick={switchScreen}
    >
      <ArrowLeftRight size={16} />
    </button>
  );
}

function PromptButton({ onCommand }: { onCommand: () => void }) {
  return (
    <button
      className="action text-primary min-w-10 text-lg font-bold"
      aria-label="command line"
      title="command line (ctrl+k)"
      onClick={onCommand}
    >
      :
    </button>
  );
}

type Props = { onCommand: () => void; notesUrl: string };

export function StatusLine({ onCommand, notesUrl }: Props) {
  const { pathname } = useLocation();
  const unsent = useMutationState({
    filters: { predicate: isUnsentCreate },
    select: (m) => m.mutationId,
  }).length;
  return (
    <nav className="status" aria-label="views">
      <span className="brand">
        <SquareTerminal size={17} />
        lively
      </span>
      <div className="windows">
        {views.map((name, index) => {
          const current = pathname.split("/")[1] === name;
          const Icon = icons[index];
          return (
            <Link
              key={name}
              aria-label={name}
              title={name}
              aria-current={current ? "page" : undefined}
              to={index ? `/${name}` : notesUrl}
              ref={(el) => {
                if (current) el?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
              }}
            >
              <b>{index + 1}</b>
              <span className={current ? "" : "hidden lg:inline"}>{name}</span>
              {!current && <Icon className="lg:hidden" size={16} />}
            </Link>
          );
        })}
      </div>
      <Update />
      <Signal />
      {unsent > 0 && <span className="text-pending">{unsent} unsent</span>}
      <FocusStatus />
      <Time />
      <ScreenSwitch />
      <PromptButton onCommand={onCommand} />
    </nav>
  );
}

function NoteLocation({ section }: { section: string }) {
  const { data } = useSections();
  const name = data?.find((item) => item._id === section)?.title;
  return (
    <>notes{section !== "default" && name && <span className="text-foreground">/{name}</span>}</>
  );
}

export function TopLine({ onCommand, section }: { onCommand: () => void; section: string }) {
  const view = useLocation().pathname.split("/")[1];
  return (
    <header className="topline">
      <span className="text-primary flex-1 truncate font-semibold">
        ~/{view === "notes" ? <NoteLocation section={section} /> : view}
      </span>
      <Update />
      <Signal />
      <PromptButton onCommand={onCommand} />
    </header>
  );
}

export function Navigation({ notesUrl, keyboard }: { notesUrl: string; keyboard: boolean }) {
  const view = useLocation().pathname.split("/")[1];
  const [more, setMore] = useState(false);
  const install = useInstall((s) => s.install);
  const items = views.map((name, index) => {
    const Icon = icons[index];
    return (
      <Link
        key={name}
        aria-current={view === name ? "page" : undefined}
        to={index ? `/${name}` : notesUrl}
        replace={index >= 4}
        onClick={() => setMore(false)}
      >
        <Icon size={20} />
        {name}
      </Link>
    );
  });
  return (
    <>
      <nav aria-label="views" className="bottomline" inert={keyboard}>
        {items.slice(0, 4)}
        <button
          aria-current={views.slice(4).some((v) => v === view) ? "page" : undefined}
          onClick={() => setMore(true)}
        >
          <Ellipsis size={20} />
          more
        </button>
      </nav>
      <Dialog open={more} onOpenChange={setMore}>
        <DialogContent className="sheet max-w-sm">
          <DialogTitle>more</DialogTitle>
          <nav className="[&>*:hover]:bg-secondary [&>[aria-current]]:text-primary flex flex-col [&>*]:flex [&>*]:min-h-12 [&>*]:items-center [&>*]:gap-4 [&>*]:border-t [&>*]:px-2">
            {items.slice(4)}
            {install && (
              <button onClick={install}>
                <Download size={20} />
                install
              </button>
            )}
          </nav>
        </DialogContent>
      </Dialog>
    </>
  );
}
