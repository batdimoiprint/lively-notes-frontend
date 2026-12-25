import { isAxiosError } from "axios";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_SECTION,
  deleteNotes,
  NOTES_KEY,
  patchCachedNote,
  postNote,
  saveNote,
} from "@/api/notes";
import { queryClient } from "@/api/queryClient";
import { SECTIONS_KEY } from "@/api/sections";
import type { Note } from "@/types/tasktypes";
import { httpStatus, isNetworkError } from "./httpErrors";

// Edits live here, not in the editor component, until the server has them.
// Closing the editor, losing the connection, or closing the app loses nothing.

export type SaveState = "saved" | "unsaved" | "saving" | "offline" | "failed" | "conflict";

interface Draft {
  title: string;
  body: string;
  sectionId?: string;
  /** Revision the edit started from. The server refuses the save if it moved on. */
  baseRevision: number;
  state: Exclude<SaveState, "saved">;
  /** Set on a conflict: the version stored by the other device. */
  theirs?: Note;
}

const SAVE_AFTER = 1500;

interface Drafts {
  drafts: Record<string, Draft>;
}

const useDrafts = create<Drafts>()(
  persist(() => ({ drafts: {} }), {
    name: "lively-note-drafts",
    merge: (stored) => {
      const drafts = { ...(stored as Drafts | undefined)?.drafts };
      // A save that was running when the app closed may not have arrived.
      for (const [id, draft] of Object.entries(drafts)) {
        if (draft.state === "saving") drafts[id] = { ...draft, state: "unsaved" };
      }
      return { drafts };
    },
  })
);

const timers = new Map<string, number>();

function refetchNotes() {
  void queryClient.invalidateQueries({ queryKey: NOTES_KEY });
  void queryClient.invalidateQueries({ queryKey: SECTIONS_KEY });
}

const getDraft = (id: string): Draft | undefined => useDrafts.getState().drafts[id];

function setDraft(id: string, draft: Draft | undefined) {
  const drafts = { ...useDrafts.getState().drafts };
  if (draft) drafts[id] = draft;
  else delete drafts[id];
  useDrafts.setState({ drafts });
}

function cancelTimer(id: string) {
  window.clearTimeout(timers.get(id));
  timers.delete(id);
}

export function editNote(note: Note, change: Partial<Pick<Note, "title" | "body">>) {
  const id = note._id;
  const draft = getDraft(id);
  setDraft(id, {
    title: draft?.title ?? note.title,
    body: draft?.body ?? note.body ?? "",
    sectionId: note.sectionId,
    baseRevision: draft?.baseRevision ?? note.revision ?? 0,
    theirs: draft?.theirs,
    ...change,
    // Typing does not settle a conflict, and a running save finishes first.
    state:
      draft && ["saving", "conflict", "deleted"].includes(draft.state) ? draft.state : "unsaved",
  });

  cancelTimer(id);
  timers.set(
    id,
    window.setTimeout(() => {
      // A title being rewritten is blank for a moment. Do not save that.
      if (getDraft(id)?.title.trim()) void saveDraft(id);
    }, SAVE_AFTER)
  );
}

async function store(id: string, draft: Draft, change: { title?: string; body: string }) {
  try {
    const { revision } = await saveNote({ _id: id, ...change, baseRevision: draft.baseRevision });
    return revision;
  } catch (error) {
    if (httpStatus(error) !== 404 || !getDraft(id)) throw error;
    // Another device deleted the note while it was edited here. Keep the text.
    const restored = await postNote({
      _id: id,
      title: change.title ?? "Untitled",
      body: change.body,
      sectionId: draft.sectionId ?? DEFAULT_SECTION,
    });
    refetchNotes();
    return restored.revision ?? 0;
  }
}

/** Sends the draft now. Does nothing without one, or while a decision is needed. */
export async function saveDraft(id: string): Promise<void> {
  cancelTimer(id);
  const sent = getDraft(id);
  if (!sent || sent.state === "saving" || sent.state === "conflict") return;
  setDraft(id, { ...sent, state: "saving" });

  const title = sent.title.trim();
  try {
    // A blank title keeps the stored one.
    const change = { ...(title && { title }), body: sent.body };
    const revision = await store(id, sent, change);
    patchCachedNote(id, { ...change, revision });

    const draft = getDraft(id);
    if (!draft) return;
    if (draft.title === sent.title && draft.body === sent.body) return setDraft(id, undefined);
    // More was typed meanwhile. It builds on what was just stored.
    setDraft(id, { ...draft, baseRevision: revision, state: "unsaved" });
    if (!timers.has(id)) await saveDraft(id);
  } catch (error) {
    const draft = getDraft(id);
    if (!draft) return;
    if (httpStatus(error) === 409 && isAxiosError<{ note: Note }>(error) && error.response) {
      const theirs = error.response.data.note;
      patchCachedNote(id, theirs);
      return setDraft(id, { ...draft, state: "conflict", theirs });
    }
    setDraft(id, { ...draft, state: isNetworkError(error) ? "offline" : "failed" });
  }
}

/** Sends every draft that is waiting, for example after a reconnect. */
export function saveAllDrafts() {
  for (const id of Object.keys(useDrafts.getState().drafts)) void saveDraft(id);
}

export function discardDraft(id: string) {
  cancelTimer(id);
  setDraft(id, undefined);
}

/** Deletes a stored note. The draft goes first, or closing the editor would restore the note. */
export function useDeleteNote() {
  return useMutation({
    mutationFn: deleteNotes,
    onMutate: (id: string) => {
      const draft = getDraft(id);
      discardDraft(id);
      return { draft };
    },
    onSuccess: (_status, id) => {
      queryClient.setQueryData<Note[]>(NOTES_KEY, (notes) => notes?.filter((n) => n._id !== id));
    },
    onError: (_error, id, context) => {
      if (context?.draft) setDraft(id, context.draft);
    },
    onSettled: refetchNotes,
  });
}

/** Settles a conflict by replacing the version from the other device. */
function keepMine(id: string) {
  const draft = getDraft(id);
  if (!draft?.theirs) return;
  const { theirs, ...mine } = draft;
  setDraft(id, { ...mine, baseRevision: theirs.revision ?? 0, state: "unsaved" });
  void saveDraft(id);
}

/** Text and save state of one note in an editor. Leaving the editor saves. */
export function useNoteDraft(note: Note) {
  const id = note._id;
  const draft = useDrafts(({ drafts }) => drafts[id]);

  useEffect(
    () => () => {
      void saveDraft(id);
    },
    [id]
  );

  return {
    title: draft?.title ?? note.title,
    body: draft?.body ?? note.body ?? "",
    state: (draft?.state ?? "saved") as SaveState,
    theirs: draft?.theirs,
    edit: useCallback(
      (change: Partial<Pick<Note, "title" | "body">>) => editNote(note, change),
      [note]
    ),
    save: useCallback(() => saveDraft(id), [id]),
    keepMine: useCallback(() => keepMine(id), [id]),
    /** Drops the draft and shows the stored version. */
    discard: useCallback(() => discardDraft(id), [id]),
  };
}

// Phones may stop a hidden app at any time.
document.addEventListener("visibilitychange", () => {
  if (document.hidden) saveAllDrafts();
});
