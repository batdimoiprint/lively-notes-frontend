import { useCallback } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { reportError } from "@/lib/interface";

// Shared, so that undo still works after moving to another view.
const useHidden = create(() => new Set<string>());

function hide(id: string, hidden: boolean) {
  useHidden.setState((prev) => {
    const next = new Set(prev);
    if (hidden) next.add(id);
    else next.delete(id);
    return next;
  }, true);
}

/**
 * Hides an item at once and deletes it when the time to undo is over.
 * Lists leave out the ids in `hidden`.
 */
export function useUndoDelete(message: string, request: (id: string) => Promise<unknown>) {
  const hidden = useHidden();

  const remove = useCallback(
    (id: string) => {
      let resolved = false;
      async function commit() {
        if (resolved) return;
        resolved = true;
        window.removeEventListener("pagehide", commit);
        try {
          await request(id);
        } catch (error) {
          reportError(error);
        } finally {
          hide(id, false);
        }
      }
      function undo() {
        resolved = true;
        window.removeEventListener("pagehide", commit);
        hide(id, false);
      }

      hide(id, true);
      window.addEventListener("pagehide", commit);
      toast(message, {
        duration: 4500,
        onAutoClose: commit,
        onDismiss: commit,
        action: { label: "undo", onClick: undo },
      });
    },
    [message, request]
  );

  return { hidden, remove };
}
