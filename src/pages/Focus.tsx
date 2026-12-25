import { Link } from "react-router-dom";
import { Pause, Play, RotateCcw, Volume2 } from "lucide-react";
import { usePomodoroSound } from "@/api/sound";
import Pane from "@/components/Pane";
import { useClock } from "@/hooks/useClock";
import {
  DAILY_TIME_BLOCKS,
  formatBlockRange,
  formatCountdown,
  getNextBlockTransition,
} from "@/lib/dailyTimeBlocks";
import { MINUTES, SESSIONS, useFocusTimer } from "@/lib/focusTimer";
import { clockTime } from "@/lib/interface";

function Pomodoro() {
  const { mode, session, running, secondsLeft, start, pause, reset } = useFocusTimer();
  const { data: sound } = usePomodoroSound();
  const done = 1 - secondsLeft / (MINUTES[mode] * 60);
  return (
    <div className="scroll flex flex-col items-center justify-center gap-4 p-4">
      <p className="muted">
        <span className="text-primary font-semibold">{mode}</span> · session {session} of {SESSIONS}
      </p>
      <p role="timer" className="text-6xl font-bold tabular-nums md:text-7xl">
        {clockTime(secondsLeft)}
      </p>
      <div className="bg-secondary h-1 w-64 max-w-full overflow-hidden rounded-full">
        <div
          className="bg-primary h-full origin-left transition-transform duration-200"
          style={{ transform: `scaleX(${done})` }}
        />
      </div>
      <div className="flex gap-2">
        <button
          className="action bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground min-w-28 px-4 font-semibold"
          onClick={running ? pause : start}
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
          {running ? "pause" : "start"}
        </button>
        <button className="action px-3" onClick={reset}>
          <RotateCcw size={16} />
          reset
        </button>
      </div>
      <Link to="/settings" className="action text-xs">
        <Volume2 size={15} />
        {sound ? "your sound" : "two short tones"}
      </Link>
    </div>
  );
}

function TimeBlocks() {
  const now = useClock();
  const { activeBlock, nextTransitionAt } = getNextBlockTransition(now);
  return (
    <div className="scroll">
      <div className="px-4 pt-2 pb-4">
        <p className="muted">
          <span className="text-primary font-semibold">{activeBlock.label}</span> until{" "}
          {nextTransitionAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
        </p>
        <p className="text-2xl font-bold tabular-nums">
          {formatCountdown(nextTransitionAt.getTime() - now.getTime())}
        </p>
      </div>
      <ul className="border-b">
        {DAILY_TIME_BLOCKS.map((block) => {
          const active = block.id === activeBlock.id;
          return (
            <li
              key={block.id}
              aria-current={active ? "time" : undefined}
              data-selected={active}
              className="row flex min-h-11 items-center justify-between gap-3 border-t px-4"
            >
              {block.label}
              <span className={active ? "text-xs" : "muted text-xs"}>
                {formatBlockRange(block)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function Focus() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 md:flex-row">
      <Pane title="pomodoro" main className="flex-[1.2]">
        <Pomodoro />
      </Pane>
      <Pane title="time blocks">
        <TimeBlocks />
      </Pane>
    </div>
  );
}
