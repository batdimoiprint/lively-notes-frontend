import { expect, it } from "vitest";
import { followTheme, usePreferences } from "./preferences";

it("marks the page while the app is on the second screen", () => {
  const stop = followTheme();
  const marked = () => document.documentElement.classList.contains("second-screen");
  expect(marked()).toBe(false);
  usePreferences.getState().switchScreen();
  expect(marked()).toBe(true);
  usePreferences.getState().switchScreen();
  expect(marked()).toBe(false);
  stop();
});
