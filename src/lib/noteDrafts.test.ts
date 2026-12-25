import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { AxiosError } from "axios";
import { createElement } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as notesApi from "@/api/notes";
import { queryClient } from "@/api/queryClient";
import type { Note } from "@/types/tasktypes";
import { discardDraft, saveAllDrafts, useDeleteNote, useNoteDraft } from "./noteDrafts";

const stored: Note = { _id: "n1", title: "Title", body: "body", revision: 4 };
const cached = () => queryClient.getQueryData<Note[]>(notesApi.NOTES_KEY)![0];

function refusal(status: number, data?: unknown) {
  const error = new AxiosError("refused");
  error.response = { status, data } as AxiosError["response"];
  return error;
}

function open() {
  return renderHook(() => useNoteDraft(cached()));
}

const save = vi.spyOn(notesApi, "saveNote");
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  queryClient.setQueryData(notesApi.NOTES_KEY, [stored]);
  let revision = 4;
  save.mockReset().mockImplementation(async () => ({ revision: ++revision }));
});
afterEach(() => {
  discardDraft("n1");
  vi.useRealTimers();
});

it("saves once after a pause, then again only after more typing", async () => {
  const { result, rerender } = open();
  act(() => result.current.edit({ body: "b" }));
  act(() => result.current.edit({ body: "bo" }));
  expect(result.current.state).toBe("unsaved");
  await wait(1500);
  expect(save).toHaveBeenCalledExactlyOnceWith({
    _id: "n1",
    title: "Title",
    body: "bo",
    baseRevision: 4,
  });
  rerender();
  expect(result.current).toMatchObject({ state: "saved", body: "bo" });
  expect(cached().revision).toBe(5);
  await wait(10_000);
  expect(save).toHaveBeenCalledOnce();
});

it("saves at once when the editor closes", async () => {
  const { result, unmount } = open();
  act(() => result.current.edit({ body: "typed and closed" }));
  unmount();
  await wait(0);
  expect(save).toHaveBeenCalledOnce();
  expect(cached().body).toBe("typed and closed");
});

it("saves text typed during a save on top of the new revision", async () => {
  let finish!: (value: { revision: number }) => void;
  save.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  const { result } = open();
  act(() => result.current.edit({ body: "one" }));
  await wait(1500);
  act(() => result.current.edit({ body: "one two" }));
  expect(result.current.state).toBe("saving");
  await act(async () => finish({ revision: 5 }));
  expect(result.current.body).toBe("one two");
  await wait(1500);
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({ body: "one two", baseRevision: 5 })
  );
  expect(save).toHaveBeenCalledTimes(2);
});

it("does not save a blank title", async () => {
  const { result } = open();
  act(() => result.current.edit({ title: "" }));
  await wait(5000);
  expect(save).not.toHaveBeenCalled();
  await act(() => result.current.save());
  expect(save.mock.calls[0][0]).not.toHaveProperty("title");
});

it("keeps text typed offline and sends it on reconnect", async () => {
  save.mockRejectedValueOnce(new AxiosError("Network Error"));
  const { result, unmount } = open();
  act(() => result.current.edit({ body: "on the train" }));
  await wait(1500);
  expect(result.current.state).toBe("offline");
  expect(localStorage.getItem("lively-note-drafts")).toContain("on the train");
  save.mockRejectedValueOnce(new AxiosError("Network Error"));
  unmount();
  await wait(0);

  saveAllDrafts();
  await wait(0);
  expect(cached().body).toBe("on the train");
  expect(localStorage.getItem("lively-note-drafts")).not.toContain("on the train");
});

it("asks which version to keep when another device saved first", async () => {
  const theirs = { ...stored, body: "theirs", revision: 9 };
  save.mockRejectedValueOnce(refusal(409, { error: "changed", note: theirs }));
  const { result, rerender } = open();
  act(() => result.current.edit({ body: "mine" }));
  await wait(1500);
  expect(result.current).toMatchObject({ state: "conflict", body: "mine", theirs });

  // Typing on does not overwrite the other version.
  act(() => result.current.edit({ body: "mine!" }));
  await wait(5000);
  expect(save).toHaveBeenCalledOnce();

  await act(async () => result.current.keepMine());
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({ body: "mine!", baseRevision: 9 })
  );
  rerender();
  expect(result.current).toMatchObject({ state: "saved", body: "mine!" });
});

it("can load the other version instead", async () => {
  const theirs = { ...stored, body: "theirs", revision: 9 };
  save.mockRejectedValueOnce(refusal(409, { error: "changed", note: theirs }));
  const { result, rerender } = open();
  act(() => result.current.edit({ body: "mine" }));
  await wait(1500);
  act(() => result.current.discard());
  rerender();
  expect(result.current).toMatchObject({ state: "saved", body: "theirs" });
});

it("brings back a note that was deleted elsewhere while it was edited", async () => {
  save.mockRejectedValueOnce(refusal(404));
  const post = vi
    .spyOn(notesApi, "postNote")
    .mockImplementation(async (note) => ({ ...note, revision: 1 }));
  const { result } = open();
  act(() => result.current.edit({ body: "still here" }));
  await wait(1500);
  expect(post).toHaveBeenCalledWith(
    expect.objectContaining({ _id: "n1", title: "Title", body: "still here" })
  );
  expect(result.current.state).toBe("saved");
});

it("does not bring back a note deleted here", async () => {
  const post = vi.spyOn(notesApi, "postNote");
  vi.spyOn(notesApi, "deleteNotes").mockResolvedValue(200);
  const { result, unmount } = open();
  const remove = renderHook(() => useDeleteNote(), {
    wrapper: ({ children }) =>
      createElement(QueryClientProvider, { client: queryClient }, children),
  });
  act(() => result.current.edit({ body: "never mind" }));
  await act(async () => remove.result.current.mutate("n1"));
  unmount();
  await wait(5000);
  expect(save).not.toHaveBeenCalled();
  expect(post).not.toHaveBeenCalled();
});
