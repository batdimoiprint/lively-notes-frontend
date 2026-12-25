import { useNavigate } from "react-router-dom";
import { onlineManager } from "@tanstack/react-query";
import { toast } from "sonner";
import { useCreateNote } from "@/api/notes";
import { queryClient } from "@/api/queryClient";
import { useCreateTodo } from "@/api/todos";
import type { Action } from "@/lib/commands";
import { dateTitle, notesPath, openCapture, signOut } from "@/lib/interface";
import { saveAllDrafts } from "@/lib/noteDrafts";
import { resumeCreates } from "@/lib/offlineQueue";
import { usePreferences } from "@/lib/preferences";

async function sync() {
  saveAllDrafts();
  resumeCreates();
  const arrived = await queryClient
    .refetchQueries({ type: "active" }, { throwOnError: true })
    .then(() => onlineManager.isOnline())
    .catch(() => false);
  if (arrived) toast.success("up to date");
  else toast.error("couldn’t reach the server");
}

/** Runs what the command line returned. New notes go to `section`. */
export function useCommands(section: string, onHelp: () => void) {
  const navigate = useNavigate();
  const createNote = useCreateNote();
  const createTodo = useCreateTodo();
  const setTheme = usePreferences((s) => s.setTheme);
  // The open command line has its own history entry. The new page takes it over.
  const open = (to: string) => navigate(to, { replace: !!history.state?.overlay });

  return (action: Action) => {
    if (action.type === "open") return void open(action.to);
    if (action.type === "theme") return setTheme(action.theme);
    if (action.type === "sync") return void sync();
    if (action.type === "help") return onHelp();
    if (action.type === "logout") return void signOut();
    if (action.type === "todo") {
      createTodo(action.text);
      return void toast.success("todo added");
    }
    if (!action.text) return openCapture();
    const id = createNote({ title: dateTitle(), body: action.text, sectionId: section });
    toast.success("note saved", {
      action: { label: "open", onClick: () => open(notesPath(section, id)) },
    });
  };
}
