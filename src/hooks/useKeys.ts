import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { EDITABLE, views } from "@/lib/interface";

const STEPS: Record<string, number> = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 };

const shown = (selector: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLElement>(selector)].filter((el) => el.getClientRects().length);

/** Moves the focus through the list of the focused pane, or of the view. */
function step(from: HTMLElement, key: string) {
  const items = "[data-list-item]:not(:disabled)";
  let list = shown(items, from.closest(".pane") ?? undefined);
  // Without a focused list, arrow keys keep scrolling the page.
  const arrow = key.startsWith("Arrow");
  if (arrow && (!list.length || !from.closest(".pane"))) return false;
  if (!list.length) list = shown(items);
  const row = from.closest("[data-row]");
  const at = list.findIndex((el) => el === from || (row && el.closest("[data-row]") === row));
  const current = at < 0 ? list.findIndex((el) => el.hasAttribute("aria-current")) : at;
  const next = current < 0 ? list[0] : list[current + STEPS[key]];
  next?.focus();
  next?.scrollIntoView({ block: "nearest" });
  return !!next;
}

interface Keys {
  notesUrl: string;
  onCommand: () => void;
  onHelp: () => void;
}

/** Keys for the whole app. Single keys wait while text is edited or a dialog is open. */
export function useKeys(keys: Keys) {
  const navigate = useNavigate();
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  });

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const { key, ctrlKey, metaKey, altKey } = event;
      if (event.defaultPrevented || event.isComposing) return;
      if (document.querySelector("[role=dialog], [role=menu], [role=listbox]")) return;
      const { notesUrl, onCommand, onHelp } = latest.current;
      const target = event.target instanceof HTMLElement ? event.target : document.body;

      if ((ctrlKey || metaKey) && !altKey && key.toLowerCase() === "k") {
        event.preventDefault();
        return onCommand();
      }
      if (ctrlKey || metaKey || altKey) return;
      if (target.closest(EDITABLE)) {
        if (key === "Escape") target.blur();
        return;
      }

      const view = views[Number(key) - 1];
      if (view) navigate(view === "notes" ? notesUrl : `/${view}`);
      else if (key === ":") onCommand();
      else if (key === "?") onHelp();
      else if (key === "/") shown("[data-search]")[0]?.focus();
      else if (key === "Escape") shown("[data-back]")[0]?.click();
      else if (!(key in STEPS) || target.closest("[role=grid], [role=slider]")) return;
      else if (!step(target, key)) return;
      event.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);
}
