import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Theme = "dark" | "light";
export type Effect = "matrix" | "photo" | "snow" | "fireworks";

interface Preferences {
  theme: Theme;
  /** Backgrounds behind the app. All off until switched on in settings. */
  effects: Record<Effect, boolean>;
  setTheme: (theme: Theme) => void;
  setEffect: (effect: Effect, on: boolean) => void;
}

/** Choices that belong to this device rather than to the account. */
export const usePreferences = create<Preferences>()(
  persist(
    (set) => ({
      theme: "dark",
      effects: { matrix: false, photo: false, snow: false, fireworks: false },
      setTheme: (theme) => set({ theme }),
      setEffect: (effect, on) => set(({ effects }) => ({ effects: { ...effects, [effect]: on } })),
    }),
    // index.html reads the theme from this key before the first paint.
    { name: "lively-preferences" }
  )
);

/** Keeps the page and the browser chrome in the chosen theme. */
export function followTheme() {
  const apply = ({ theme }: Preferences) => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    const background = getComputedStyle(root).getPropertyValue("--background").trim();
    if (background) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
    }
  };
  apply(usePreferences.getState());
  return usePreferences.subscribe(apply);
}
