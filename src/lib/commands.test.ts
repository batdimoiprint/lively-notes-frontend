import { expect, test } from "vitest";
import { suggest, type CommandData } from "./commands";

const data: CommandData = {
  notes: [
    { _id: "n1", title: "Plans for packing", body: "" },
    { _id: "n2", title: "Packing list", body: "charger" },
    { _id: "n3", title: "Packing later", body: "", sync: "queued" },
  ],
  sections: [{ _id: "school", title: "School work" }],
  files: [{ path: "work/plan.md", size: 1, updatedAt: "" }],
};
const lines = (input: string) => suggest(input, data).suggestions.map(({ line }) => line);
const first = (input: string) => suggest(input, data).suggestions[0]?.action;

test("the text of a note or todo is taken as typed", () => {
  expect(first(":todo Buy  Milk at 5")).toEqual({ type: "todo", text: "Buy  Milk at 5" });
  expect(first("NOTE find the keys")).toEqual({ type: "note", text: "find the keys" });
  expect(first("note")).toEqual({ type: "note", text: "" });
});

test("a command that still needs its text does nothing yet", () => {
  expect(lines("todo")[0]).toBe("todo");
  expect(first("todo")).toBeUndefined();
  expect(first("todo ")).toBeUndefined();
});

test("a view opens by its name alone", () => {
  expect(first("todos")).toEqual({ type: "open", to: "/todos" });
  expect(first("cal")).toEqual({ type: "open", to: "/calendar" });
});

test("titles that start with the text come first, unsent notes are left out", () => {
  expect(lines("open packing")).toEqual(["open Packing list", "open Plans for packing"]);
  expect(first("open list pack")).toEqual({ type: "open", to: "/notes/n2" });
});

test("sections, vault files, themes, and searches lead to their place", () => {
  expect(first("section work")).toEqual({ type: "open", to: "/notes?s=school" });
  expect(first("vault plan")).toEqual({ type: "open", to: "/vault/work/plan.md" });
  expect(first("theme l")).toEqual({ type: "theme", theme: "light" });
  expect(first("find a&b")).toEqual({ type: "open", to: "/notes?q=a%26b" });
  expect(suggest("find charger", data).suggestions[0].hint).toBe("1 note");
});

test("says why a line cannot run", () => {
  expect(suggest("dance", data)).toEqual({ suggestions: [], problem: "unknown command: dance" });
  expect(suggest("open nothing", data).problem).toBe("open: nothing matches “nothing”");
  expect(suggest("logout now", data).problem).toBe("logout takes no argument");
});
