import type { EdenFields } from "@/api/eden";

/** The usual title of a day, for example "TASKS 12-26-26". */
export function edenTitle(date: string) {
  const [year, month, day] = date.split("-");
  return `TASKS ${Number(month)}-${Number(day)}-${year.slice(-2)}`;
}

/** True for a title that was made from the date, so it may follow a new date. */
export const isDayTitle = (title: string) => !title.trim() || /^TASKS? /.test(title);

export const hasBlocker = ({ blockers }: Pick<EdenFields, "blockers">) =>
  !/^\s*(none)?\s*$/i.test(blockers);

export function matchesEntry(entry: EdenFields, query: string) {
  const text = [
    entry.title,
    entry.date,
    entry.whatIdidLastWorkday,
    entry.whatIWillDoToday,
    entry.blockers,
    entry.notes,
  ]
    .join("\n")
    .toLowerCase();
  return text.includes(query.trim().toLowerCase());
}

/** An entry the way it is posted to the team chat. */
export function standupText(entry: EdenFields) {
  const { title, whatIdidLastWorkday, whatIWillDoToday, blockers, notes } = entry;
  return [
    `${title}\nWhat I did last workday:\n${whatIdidLastWorkday || "None"}`,
    `What I will do today:\n${whatIWillDoToday || "None"}`,
    `Blockers/Urgent Concerns/Other Concerns:\n${blockers || "None"}`,
    notes && `Notes:\n${notes}`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function edenMarkdown(entries: EdenFields[]) {
  return entries
    .map((entry) =>
      [
        `# ${entry.title} (${entry.date})`,
        `### What I did last workday:\n${entry.whatIdidLastWorkday}`,
        `### What I will do today:\n${entry.whatIWillDoToday}`,
        `### Blockers / Urgent Concerns / Other Concerns:\n${entry.blockers}`,
        entry.notes && `### Notes:\n${entry.notes}`,
        "---",
      ]
        .filter(Boolean)
        .join("\n\n")
    )
    .join("\n\n");
}
