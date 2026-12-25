import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import api from "@/api/axiosInstance";
import { queryClient } from "@/api/queryClient";
import { openCapture } from "@/lib/interface";
import QuickNote from "./QuickNote";

vi.mock("@/api/axiosInstance", () => ({
  default: {
    get: vi.fn(async (url: string) => ({
      data: url.includes("sections") ? [{ _id: "school", title: "School", order: 1 }] : [],
    })),
    post: vi.fn(async (_url: string, note: object) => ({ data: note })),
  },
}));

const DRAFT = "quick-capture-draft";

function open() {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/notes"]}>
        <QuickNote section="school" />
      </MemoryRouter>
    </QueryClientProvider>
  );
  act(openCapture);
}
const save = () =>
  fireEvent.keyDown(screen.getByLabelText("note body"), { key: "Enter", ctrlKey: true });

beforeEach(() => {
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null });
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  localStorage.clear();
  vi.clearAllMocks();
  Reflect.deleteProperty(document, "elementFromPoint");
});

test("continues the text left behind and stores it in the current section", async () => {
  localStorage.setItem(DRAFT, "Call **Kim**");
  open();
  expect(screen.getByLabelText("note body").querySelector("strong")).toHaveTextContent("Kim");
  await screen.findByRole("option", { name: "School" });

  save();
  await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
  expect(vi.mocked(api.post).mock.calls[0]).toEqual([
    "/api/notes/",
    {
      _id: expect.any(String),
      title: expect.stringMatching(/\d{4}/),
      body: "Call **Kim**",
      sectionId: "school",
    },
  ]);
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(localStorage.getItem(DRAFT)).toBeNull();
});

test("a title alone is enough, nothing at all is not", async () => {
  open();
  save();
  expect(screen.getByRole("button", { name: "save" })).toBeDisabled();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("note title"), { target: { value: " Ideas " } });
  save();
  await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
  expect(vi.mocked(api.post).mock.calls[0][1]).toMatchObject({ title: "Ideas", body: "" });
});
