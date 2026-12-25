import { expect, test } from "vitest";
import { matchNotes, sectionOf } from "./notes";

const notes = [
  { _id: "a", title: "Trip", body: "- [ ] Pack the **charger**" },
  { _id: "b", title: "snake\\_case names", body: "" },
  { _id: "c", title: "Charger", body: "Return it" },
];
const found = (text: string) => matchNotes(notes, text).map(({ _id }) => _id);

test("notes match on title and body, whatever the case", () => {
  expect(found(" CHARGER ")).toEqual(["a", "c"]);
  expect(found("missing")).toEqual([]);
});

test("the search sees the text as it is shown, without its Markdown", () => {
  expect(found("the charger")).toEqual(["a"]);
  expect(found("snake_case")).toEqual(["b"]);
  expect(found("**")).toEqual([]);
});

test("no text finds nothing", () => {
  expect(found("  ")).toEqual([]);
});

test("a note whose section is gone is listed under the default one", () => {
  const note = { ...notes[0], sectionId: "school" };
  expect(sectionOf(note, [{ _id: "school" }])).toBe("school");
  expect(sectionOf(note, [{ _id: "default" }])).toBe("default");
});
