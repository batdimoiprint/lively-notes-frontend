import { toast } from "sonner";
import { errorMessage } from "./httpErrors";
import { Logout } from "@/api/auth";
import { endSession } from "./session";

export const views = [
  "notes",
  "todos",
  "calendar",
  "jobs",
  "vault",
  "pictures",
  "eden",
  "focus",
  "settings",
] as const;
export type View = (typeof views)[number];
/** Elements that take typed text. */
export const EDITABLE =
  "input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file]), textarea, select, [contenteditable=true]";
export function reportError(error: unknown) {
  toast.error(errorMessage(error));
}
export async function signOut() {
  try {
    await Logout();
  } catch (error) {
    reportError(error);
  } finally {
    endSession();
  }
}
export const clockTime = (seconds: number) =>
  [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
export const notesPath = (section?: string, id?: string) => {
  const path = id ? `/notes/${encodeURIComponent(id)}` : "/notes";
  return section && section !== "default" ? `${path}?s=${encodeURIComponent(section)}` : path;
};
export const vaultPath = (path: string) =>
  `/vault/${path.split("/").map(encodeURIComponent).join("/")}`;
/** Title of a note that was saved without one. */
export const dateTitle = (date = new Date()) =>
  date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
export const CAPTURE = "open-quick-capture";
export function openCapture() {
  window.dispatchEvent(new Event(CAPTURE));
}
