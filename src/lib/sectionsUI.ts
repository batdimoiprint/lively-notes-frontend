import { type Section } from "@/api/sections";
import { DEFAULT_SECTION, sectionOf } from "@/api/notes";
import type { Note } from "@/types/tasktypes";

export function sectionsWithCounts(data: Section[] = [], notes: Note[] = []) {
  const base = data.find((s) => s._id === DEFAULT_SECTION) ?? {
    _id: DEFAULT_SECTION,
    title: "Notes",
    order: 0,
    createdAt: "",
  };
  const sections = [base, ...data.filter((s) => s._id !== DEFAULT_SECTION)];
  const counts = new Map<string, number>();
  for (const note of notes) {
    const key = sectionOf(note, sections);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return sections.map((s) => ({ ...s, noteCount: counts.get(s._id) ?? 0 }));
}
