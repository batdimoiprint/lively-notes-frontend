import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import Sections from "./Sections";

const actions = vi.hoisted(() => ({
  add: vi.fn(),
  rename: vi.fn(),
  reorder: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("@/api/sections", () => ({
  useCreateSection: () => ({ mutate: actions.add }),
  useRenameSection: () => ({ mutate: actions.rename }),
  useReorderSections: () => ({ mutate: actions.reorder }),
  useDeleteSection: () => ({ mutate: actions.delete }),
}));
vi.mock("@/api/notes", () => ({ DEFAULT_SECTION: "default" }));
vi.mock("@/lib/interface", () => ({ reportError: vi.fn() }));

const sections = ["default", "school", "work"].map((_id, order) => ({
  _id,
  order,
  title: order ? _id : "notes",
  createdAt: "",
  noteCount: order,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function show(compact = false) {
  const onSelect = vi.fn();
  render(<Sections selected="school" sections={sections} compact={compact} onSelect={onSelect} />);
  return onSelect;
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

test("keeps the default section fixed and permits renaming it", () => {
  show();
  click("actions for notes");
  expect(screen.queryByRole("button", { name: "delete" })).toBeNull();
  expect(screen.queryByRole("button", { name: "move down" })).toBeNull();
  click("rename");
  fireEvent.change(screen.getByLabelText("section name"), { target: { value: "  home  " } });
  click("save section");
  expect(actions.rename).toHaveBeenCalledWith(
    { _id: "default", title: "home" },
    expect.objectContaining({ onError: expect.any(Function) })
  );
});

test("sends only custom section ids in the new order", () => {
  show();
  click("actions for school");
  expect(screen.queryByRole("button", { name: "move up" })).toBeNull();
  click("move down");
  expect(actions.reorder).toHaveBeenCalledWith(["work", "school"], expect.any(Object));
  click("actions for work");
  click("move up");
  expect(actions.reorder).toHaveBeenCalledTimes(2);
});

test("explains migration, allows cancel and switches only on successful deletion", () => {
  const select = show();
  click("actions for school");
  click("delete");
  expect(screen.getByText(/notes move to the default section/)).toBeVisible();
  click("cancel");
  expect(actions.delete).not.toHaveBeenCalled();
  click("actions for school");
  click("delete");
  actions.delete.mockImplementationOnce((id, { onSuccess }) => {
    expect(id).toBe("school");
    expect(select).not.toHaveBeenCalled();
    onSuccess();
  });
  click("delete");
  expect(select).toHaveBeenCalledWith("default");
});

test("selects from the strip and adds a trimmed name inside the sheet", () => {
  const select = show(true);
  click("work 2");
  expect(select).toHaveBeenCalledWith("work");
  click("manage sections");
  const sheet = within(screen.getByRole("dialog", { name: "sections" }));
  fireEvent.click(sheet.getByRole("button", { name: "add section" }));
  const save = sheet.getByRole("button", { name: "save section" });
  expect(save).toBeDisabled();
  fireEvent.change(sheet.getByLabelText("section name"), { target: { value: "  ideas  " } });
  fireEvent.click(save);
  expect(actions.add).toHaveBeenCalledWith(
    "ideas",
    expect.objectContaining({ onError: expect.any(Function) })
  );
});
