import { create } from "zustand";
import { persist } from "zustand/middleware";
import { queryClient } from "@/api/queryClient";
import { getPomodoroSound } from "@/api/sound";

export type FocusMode = "work" | "short break" | "long break";

export const MINUTES: Record<FocusMode, number> = { work: 25, "short break": 5, "long break": 15 };
/** Work sessions before a long break. */
export const SESSIONS = 4;

interface FocusTimer {
  mode: FocusMode;
  /** The work session that runs, or that ended before the current break. */
  session: number;
  running: boolean;
  secondsLeft: number;
  /** When the running phase ends, so that a throttled or closed page stays on time. */
  endsAt: number | null;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

const phase = (mode: FocusMode, session: number) => ({
  mode,
  session,
  secondsLeft: MINUTES[mode] * 60,
});

function nextPhase({ mode, session }: FocusTimer) {
  if (mode === "work") return phase(session < SESSIONS ? "short break" : "long break", session);
  return phase("work", mode === "long break" ? 1 : session + 1);
}

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

/** Runs across views, and goes on after a reload. */
export const useFocusTimer = create<FocusTimer>()(
  persist(
    (set, get) => ({
      ...phase("work", 1),
      running: false,
      endsAt: null,
      start: () => {
        if (get().running) return;
        void loadSound();
        set(({ secondsLeft }) => ({ running: true, endsAt: Date.now() + secondsLeft * 1000 }));
      },
      pause: () => set({ running: false, endsAt: null }),
      reset: () => set({ ...phase("work", 1), running: false, endsAt: null }),
    }),
    {
      name: "lively-focus-timer",
      merge: (stored, initial) => {
        const timer = { ...initial, ...(stored as Partial<FocusTimer> | undefined) };
        if (!timer.running || !timer.endsAt) return { ...timer, running: false, endsAt: null };
        // It ended while the app was closed. Wait in the next phase.
        if (timer.endsAt <= Date.now()) {
          return { ...timer, ...nextPhase(timer), running: false, endsAt: null };
        }
        return { ...timer, secondsLeft: secondsUntil(timer.endsAt) };
      },
    }
  )
);

function tick() {
  const timer = useFocusTimer.getState();
  if (!timer.running || !timer.endsAt) return;
  const secondsLeft = secondsUntil(timer.endsAt);
  if (secondsLeft > 0) {
    if (secondsLeft !== timer.secondsLeft) useFocusTimer.setState({ secondsLeft });
    return;
  }
  void playSound();
  const next = nextPhase(timer);
  useFocusTimer.setState({ ...next, endsAt: Date.now() + next.secondsLeft * 1000 });
}

let interval: number | undefined;
function followRunning({ running }: FocusTimer) {
  if (running) {
    interval ??= window.setInterval(tick, 250);
  } else {
    window.clearInterval(interval);
    interval = undefined;
  }
}
followRunning(useFocusTimer.getState());
useFocusTimer.subscribe(followRunning);

/** The uploaded sound, or null when there is none. */
const loadSound = () =>
  queryClient
    .fetchQuery({
      queryKey: ["pomodoroSound"],
      queryFn: getPomodoroSound,
      staleTime: Infinity,
      retry: false,
    })
    .catch(() => null);

async function playSound() {
  const sound = await loadSound();
  if (!sound) return beep();
  const url = URL.createObjectURL(sound);
  const audio = new Audio(url);
  audio.onended = () => URL.revokeObjectURL(url);
  await audio.play().catch(beep);
}

/** Two short tones, so a phase never ends in silence. */
function beep() {
  const context = new AudioContext();
  for (const [index, frequency] of [660, 880].entries()) {
    const start = context.currentTime + index * 0.25;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.2, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
    tone.connect(volume).connect(context.destination);
    tone.start(start);
    tone.stop(start + 0.25);
    if (index === 1) tone.onended = () => void context.close();
  }
}
