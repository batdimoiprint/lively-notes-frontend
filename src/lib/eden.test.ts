import { describe, expect, test } from "vitest";
import { edenMarkdown, edenTitle, hasBlocker, isDayTitle, matchesEntry, standupText } from "./eden";

const entry = {
  title: "TASKS 12-26-26",
  date: "2026-12-26",
  whatIdidLastWorkday: "• Checked the build",
  whatIWillDoToday: "• Write the report",
  blockers: "None",
  notes: "",
};

test("the title comes from the date and follows it until it is changed", () => {
  expect(edenTitle("2026-09-07")).toBe("TASKS 9-7-26");
  expect(["", "TASK 9-26-26", "TASKS 9-7-26"].every(isDayTitle)).toBe(true);
  expect(isDayTitle("Demo day")).toBe(false);
});

test("an empty field and “none” are not blockers", () => {
  expect(["", " ", "None", " none "].some((blockers) => hasBlocker({ blockers }))).toBe(false);
  expect(hasBlocker({ blockers: "None yet, waiting for access" })).toBe(true);
});

test("search looks at every field", () => {
  for (const query of ["tasks 12", "2026-12", "CHECKED", "report", " none "])
    expect(matchesEntry(entry, query)).toBe(true);
  expect(matchesEntry(entry, "holiday")).toBe(false);
});

describe("copying and exporting", () => {
  test("the standup names every part and leaves out empty notes", () => {
    expect(standupText({ ...entry, blockers: "" })).toBe(
      `TASKS 12-26-26
What I did last workday:
• Checked the build

What I will do today:
• Write the report

Blockers/Urgent Concerns/Other Concerns:
None`
    );
    expect(standupText({ ...entry, notes: "Ask Kim" })).toMatch(/\n\nNotes:\nAsk Kim$/);
  });

  test("the Markdown file has one heading per entry", () => {
    const text = edenMarkdown([entry, { ...entry, title: "TASKS 12-25-26", notes: "Ask Kim" }]);
    expect(text.match(/^# .+$/gm)).toEqual([
      "# TASKS 12-26-26 (2026-12-26)",
      "# TASKS 12-25-26 (2026-12-26)",
    ]);
    expect(text.match(/^### Notes:$/gm)).toHaveLength(1);
  });
});
