import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as sound from "@/api/sound";
import { useFocusTimer } from "./focusTimer";

const timer = () => useFocusTimer.getState();
const minutes = (count: number) => vi.advanceTimersByTimeAsync(count * 60_000);
const play = vi.fn(async () => undefined);

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(sound, "getPomodoroSound").mockResolvedValue(new Blob(["sound"]));
  URL.createObjectURL = () => "blob:sound";
  vi.stubGlobal(
    "Audio",
    vi.fn(() => ({ play }))
  );
});

afterEach(() => {
  timer().reset();
  play.mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("goes through four work sessions, the breaks, and starts over", async () => {
  timer().start();
  const phases = [];
  for (const length of [25, 5, 25, 5, 25, 5, 25, 15, 25]) {
    phases.push(`${timer().mode} ${timer().session}`);
    expect(timer().secondsLeft).toBe(length * 60);
    await minutes(length);
  }
  expect(phases).toEqual([
    "work 1",
    "short break 1",
    "work 2",
    "short break 2",
    "work 3",
    "short break 3",
    "work 4",
    "long break 4",
    "work 1",
  ]);
  expect(play).toHaveBeenCalledTimes(9);
});

it("keeps the time that was left when it is paused", async () => {
  timer().start();
  await minutes(10);
  timer().pause();
  await minutes(60);
  expect(timer()).toMatchObject({ running: false, secondsLeft: 15 * 60 });
  timer().start();
  await minutes(1);
  expect(timer().secondsLeft).toBe(14 * 60);
});

it("goes on after a reload", async () => {
  timer().start();
  await minutes(5);
  vi.setSystemTime(Date.now() + 3 * 60_000);
  await useFocusTimer.persist.rehydrate();
  expect(timer()).toMatchObject({ mode: "work", running: true, secondsLeft: 17 * 60 });
});

it("waits in the next phase when it ended while the app was closed", async () => {
  timer().start();
  const stored = localStorage.getItem("lively-focus-timer")!;
  timer().pause();
  localStorage.setItem("lively-focus-timer", stored);
  vi.setSystemTime(Date.now() + 60 * 60_000);
  await useFocusTimer.persist.rehydrate();
  expect(timer()).toMatchObject({ mode: "short break", running: false, secondsLeft: 5 * 60 });
  expect(play).not.toHaveBeenCalled();
});
