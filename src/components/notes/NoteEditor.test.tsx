import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as notes from "@/api/notes";
import { queryClient } from "@/api/queryClient";
import { discardDraft } from "@/lib/noteDrafts";
import type { Note } from "@/types/tasktypes";
import NoteEditor from "./NoteEditor";

const stored: Note = { _id: "n4", title: "Plans", body: "**original**", revision: 2 };
const remote = { ...stored, title: "Updated", body: "from phone", revision: 7 };
const save = vi.spyOn(notes, "saveNote");
const body = () => screen.getByLabelText("note body");
const title = () => screen.getByLabelText("note title");
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

function EditorFromCache() {
  const { data } = useQuery({ queryKey: notes.NOTES_KEY, queryFn: notes.getNotes, enabled: false });
  const note = data![0];
  return (
    <NoteEditor
      key={note._id}
      note={note}
      actions={{ id: note._id, section: "default", sections: [], close: vi.fn(), move: vi.fn() }}
    />
  );
}

function open(note = stored) {
  queryClient.setQueryData(notes.NOTES_KEY, [note]);
  return render(
    <QueryClientProvider client={queryClient}>
      <EditorFromCache />
    </QueryClientProvider>
  );
}

function typeInSource() {
  click("source");
  fireEvent.change(body(), { target: { value: "mine" } });
}

beforeEach(() => {
  save.mockReset().mockResolvedValue({ revision: 8 });
});
afterEach(() => {
  cleanup();
  discardDraft(stored._id);
  queryClient.clear();
});

it("switches between rich text and Markdown and accepts remote changes without writing", async () => {
  open();
  expect(body().querySelector("strong")).toHaveTextContent("original");
  click("source");
  expect(body()).toHaveValue(stored.body);
  click("rich text");
  act(() => {
    queryClient.setQueryData(notes.NOTES_KEY, [remote]);
  });
  await waitFor(() => expect(body()).toHaveTextContent(remote.body));
  expect(title()).toHaveValue(remote.title);
  expect(screen.getByRole("status")).toHaveTextContent("saved");
  expect(save).not.toHaveBeenCalled();
});

it("explains source mode for unsupported Markdown and keeps the original text", () => {
  open({ ...stored, body: "[[notes/plan|today]]" });
  expect(body()).toHaveValue("[[notes/plan|today]]");
  expect(screen.getByText(/source mode/i)).toBeVisible();
  expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
});

it.each(["ctrlKey", "metaKey"])("flushes with %s+S and reports the pending write", async (key) => {
  let finish!: (result: { revision: number }) => void;
  save.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  open();
  typeInSource();
  expect(screen.getByRole("status")).toHaveTextContent("unsaved");
  fireEvent.keyDown(body(), { key: "s", [key]: true });
  expect(screen.getByRole("status")).toHaveTextContent("saving");
  expect(save).toHaveBeenCalledExactlyOnceWith({
    _id: stored._id,
    title: stored.title,
    body: "mine",
    baseRevision: 2,
  });
  await act(async () => finish({ revision: 3 }));
  await waitFor(() => expect(body()).toHaveValue("mine"));
  expect(screen.getByText("saved")).toBeVisible();
});

it("flushes the latest edit on close, including after a remote refetch", async () => {
  const editor = open();
  typeInSource();
  await act(async () => {
    queryClient.setQueryData(notes.NOTES_KEY, [remote]);
  });
  expect(body()).toHaveValue("mine");
  editor.unmount();
  expect(save).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ body: "mine", baseRevision: 2 })
  );
});

it.each([
  ["offline", new AxiosError("Network Error")],
  ["failed", new Error("refused")],
] as const)("allows a retry when %s without losing the draft", async (status, error) => {
  save.mockRejectedValueOnce(error);
  open();
  typeInSource();
  fireEvent.keyDown(body(), { key: "s", ctrlKey: true });
  expect(await screen.findByText(status)).toBeVisible();
  expect(body()).toHaveValue("mine");
  click("retry");
  expect(await screen.findByText("saved")).toBeVisible();
  expect(save).toHaveBeenCalledTimes(2);
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ body: "mine" }));
});

it.each(["keep mine", "load theirs"])(
  "keeps a conflict editable until choosing %s",
  async (choice) => {
    const conflict = new AxiosError("changed");
    conflict.response = { status: 409, data: { note: remote } } as AxiosError["response"];
    save.mockRejectedValueOnce(conflict);
    open();
    typeInSource();
    fireEvent.keyDown(body(), { key: "s", ctrlKey: true });
    expect(await screen.findByRole("alert")).toHaveTextContent("changed on another device");
    expect(screen.getByText("conflict")).toBeVisible();
    expect(body()).toHaveValue("mine");
    fireEvent.change(body(), { target: { value: "still mine" } });
    fireEvent.keyDown(body(), { key: "s", ctrlKey: true });
    expect(save).toHaveBeenCalledOnce();
    click(choice);
    expect(await screen.findByText("saved")).toBeVisible();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    if (choice === "keep mine") {
      expect(save).toHaveBeenLastCalledWith(
        expect.objectContaining({ body: "still mine", baseRevision: remote.revision })
      );
      await waitFor(() => expect(body()).toHaveValue("still mine"));
    } else {
      await waitFor(() => expect(body()).toHaveValue(remote.body));
      expect(title()).toHaveValue(remote.title);
      expect(save).toHaveBeenCalledOnce();
    }
  }
);
