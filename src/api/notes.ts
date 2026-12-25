import { useMemo } from "react";
import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
import type { Inputs, Note } from "@/types/tasktypes";
import { previewText, unescapeMarkdown } from "@/lib/markdownEditorExtensions";
import { CREATE_NOTE, isUnsentCreate, queuedCreate } from "@/lib/offlineQueue";
import { reordered, useOptimisticList } from "@/lib/optimistic";
import api from "./axiosInstance";
import { queryClient } from "./queryClient";

export const NOTES_KEY = ["notes"] as const;
export const DEFAULT_SECTION = "default";

export type NewNote = Required<Pick<Note, "_id" | "title" | "body" | "sectionId">>;

export interface SaveNoteInput {
  _id: string;
  title?: string;
  body: string;
  /** Revision the edit started from. The server answers 409 if it moved on. */
  baseRevision?: number;
}

// ── Requests ──────────────────────────────────────────────────────────

export async function getNotes() {
  const res = await api.get<Note[]>("/api/notes/");
  return res.data;
}

export async function postNote(note: NewNote) {
  const res = await api.post<Note>("/api/notes/", note);
  return res.data;
}

export async function saveNote(input: SaveNoteInput) {
  const res = await api.patch<{ revision: number }>("/api/notes/", input);
  return res.data;
}

export async function deleteNotes(id: string) {
  const res = await api.delete("/api/notes/", { data: { _id: id } });
  return res.status;
}

export async function reorderNotes(orderedIds: string[]) {
  const res = await api.patch("/api/notes/reorder", { orderedIds });
  return res.data;
}

export async function moveNoteToSection(noteId: string, sectionId: string) {
  const res = await api.patch("/api/notes/move-section", { noteId, sectionId });
  return res.data;
}

// ── Cache ─────────────────────────────────────────────────────────────

export function patchCachedNote(id: string, fields: Partial<Note>) {
  queryClient.setQueryData<Note[]>(NOTES_KEY, (notes) =>
    notes?.map((note) => (note._id === id ? { ...note, ...fields } : note))
  );
}

queryClient.setMutationDefaults(CREATE_NOTE, {
  ...queuedCreate,
  mutationFn: postNote,
  // The queued copy stays listed until this resolves, so the note never blinks.
  onSuccess: (created: Note) => {
    queryClient.setQueryData<Note[]>(NOTES_KEY, (notes = []) =>
      notes.some((note) => note._id === created._id) ? notes : [created, ...notes]
    );
    void queryClient.invalidateQueries({ queryKey: NOTES_KEY });
    void queryClient.invalidateQueries({ queryKey: ["sections"] });
  },
});

// ── Hooks ─────────────────────────────────────────────────────────────

/** Notes from the server, with the ones still waiting to be sent on top. */
export function useNotes() {
  const query = useQuery({ queryKey: NOTES_KEY, queryFn: getNotes });
  const queued = useMutationState({
    filters: { mutationKey: CREATE_NOTE, predicate: isUnsentCreate },
    select: (mutation): Note => ({
      ...(mutation.state.variables as NewNote),
      sync: mutation.state.status === "error" ? "failed" : "queued",
    }),
  });

  const data = useMemo(() => {
    if (queued.length === 0) return query.data;
    const stored = query.data ?? [];
    const waiting = queued.filter((note) => !stored.some(({ _id }) => _id === note._id));
    return [...waiting.reverse(), ...stored];
  }, [query.data, queued]);

  return { ...query, data };
}

/** Returns the id of the new note. It is listed at once and sent when possible. */
export function useCreateNote() {
  const { mutate } = useMutation<Note, Error, NewNote>({ mutationKey: CREATE_NOTE });
  return (input: Inputs) => {
    const _id = crypto.randomUUID();
    mutate({
      _id,
      title: input.title,
      body: input.body,
      sectionId: input.sectionId || DEFAULT_SECTION,
    });
    return _id;
  };
}

/** Takes the ids of one section's notes in their new order. */
export function useReorderNotes() {
  return useOptimisticList<Note, string[]>(NOTES_KEY, reorderNotes, reordered);
}

export function useMoveNote() {
  return useOptimisticList<Note, { noteId: string; sectionId: string }>(
    NOTES_KEY,
    ({ noteId, sectionId }) => moveNoteToSection(noteId, sectionId),
    (notes, { noteId, sectionId }) =>
      notes.map((note) => (note._id === noteId ? { ...note, sectionId } : note))
  );
}

/**
 * The section a note is listed under. A section deleted on another device can
 * leave its id on cached notes for a moment, and those belong to the default one.
 */
export function sectionOf(note: Note, sections: { _id: string }[] = []): string {
  return sections.some(({ _id }) => _id === note.sectionId) ? note.sectionId! : DEFAULT_SECTION;
}

/** Case-insensitive match on title and body as the list shows them, across sections. */
export function matchNotes(notes: Note[], text: string): Note[] {
  const needle = text.trim().toLocaleLowerCase();
  if (!needle) return [];
  return notes.filter((note) =>
    `${unescapeMarkdown(note.title)}\n${previewText(note.body ?? "")}`
      .toLocaleLowerCase()
      .includes(needle)
  );
}
