import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import api from "@/api/axiosInstance";
import type { EdenEntry } from "@/api/eden";
import { queryClient } from "@/api/queryClient";
import Eden from "./Eden";

vi.mock("@/api/axiosInstance", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const TODAY = "what I will do today";
let stored: EdenEntry[];
const entry = (_id: string, title: string, whatIWillDoToday: string): EdenEntry => ({
  _id,
  title,
  date: "2026-12-24",
  whatIdidLastWorkday: "",
  whatIWillDoToday,
  blockers: "None",
  notes: "",
  createdAt: "",
  updatedAt: "",
});

function open(path = "/eden") {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/eden/:id?/:mode?" element={<Eden />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
// The list has one add button for wide screens and one for phones.
const click = (name: string) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  stored = [entry("a", "Demo day", "show the board"), entry("b", "TASKS 12-23-26", "fix login")];
  vi.mocked(api.get).mockImplementation(async () => ({ data: stored }));
  vi.mocked(api.post).mockImplementation(async (_url, data) => {
    stored = [{ ...entry("", "", ""), ...(data as Partial<EdenEntry>) }, ...stored];
    return { data: stored[0] };
  });
  vi.mocked(api.patch).mockResolvedValue({ data: "" });
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  localStorage.clear();
  vi.clearAllMocks();
});

test("going back keeps the text of a new entry without storing it", async () => {
  open();
  await screen.findByText("Demo day");
  click("new entry");
  type(TODAY, "write the report");
  click("back to the notebook");
  expect(screen.queryByLabelText(TODAY)).not.toBeInTheDocument();
  expect(api.post).not.toHaveBeenCalled();

  click("new entry");
  expect(screen.getByLabelText(TODAY)).toHaveValue("write the report");
  click("save");
  expect(await screen.findByRole("button", { name: "edit entry" })).toBeInTheDocument();
  expect(vi.mocked(api.post).mock.calls[0][1]).toMatchObject({
    title: expect.stringMatching(/^TASKS \d+-\d+-\d+$/),
    whatIWillDoToday: "write the report",
    blockers: "None",
  });
  expect(localStorage).toHaveLength(0);
});

test("editing sends only what changed", async () => {
  open("/eden/a/edit");
  await screen.findByLabelText(TODAY);
  type("blockers, urgent and other concerns", "waiting for access");
  click("save");
  await waitFor(() =>
    expect(api.patch).toHaveBeenCalledExactlyOnceWith("/api/eden", {
      _id: "a",
      blockers: "waiting for access",
    })
  );
});

test("the search narrows the list and Enter opens the first match", async () => {
  open();
  const search = await screen.findByLabelText("search entries");
  await screen.findByText("Demo day");
  fireEvent.change(search, { target: { value: "LOGIN" } });
  expect(screen.queryByText("Demo day")).not.toBeInTheDocument();
  fireEvent.keyDown(search, { key: "Enter" });
  expect(await screen.findByRole("heading", { name: "TASKS 12-23-26" })).toBeInTheDocument();
});

test("entries this browser kept from before move to the server once", async () => {
  const { _id, ...old } = entry("old", "TASKS 12-1-26", "plan");
  localStorage.setItem("eden_notebook_entries_v1", JSON.stringify([{ id: _id, ...old }]));
  vi.mocked(api.post).mockResolvedValue({ data: { importedCount: 1 } });
  open();
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledExactlyOnceWith("/api/eden/import", {
      entries: [{ _id: "old", ...old }],
    })
  );
  await waitFor(() => expect(localStorage).toHaveLength(0));
});
