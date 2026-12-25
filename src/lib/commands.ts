import { matchNotes } from "@/api/notes";
import type { Section } from "@/api/sections";
import type { VaultFile } from "@/api/vault";
import type { Note } from "@/types/tasktypes";
import { notesPath, vaultPath, views } from "./interface";
import type { Theme } from "./preferences";

export type Action =
  | { type: "open"; to: string }
  | { type: "note"; text: string }
  | { type: "todo"; text: string }
  | { type: "theme"; theme: Theme }
  | { type: "sync" }
  | { type: "logout" }
  | { type: "help" };

export interface Suggestion {
  /** The command line this completes to. */
  line: string;
  hint: string;
  /** Missing while the command still needs an argument. */
  action?: Action;
}

export interface CommandData {
  notes: Note[];
  sections: Pick<Section, "_id" | "title">[];
  files: VaultFile[];
}

interface Command {
  name: string;
  argument?: string;
  hint: string;
  /** What Enter does without an argument. */
  action?: Action;
  complete?: (argument: string, data: CommandData) => Suggestion[];
}

const LIMIT = 8;

/** Items that contain every typed word, those that start with the text first. */
function match<Item>(items: Item[], text: string, label: (item: Item) => string): Item[] {
  const needle = text.toLocaleLowerCase();
  const words = needle.split(/\s+/);
  const found = items.filter((item) => {
    const name = label(item).toLocaleLowerCase();
    return words.every((word) => name.includes(word));
  });
  const starts = (item: Item) => label(item).toLocaleLowerCase().startsWith(needle);
  return [...found.filter(starts), ...found.filter((item) => !starts(item))].slice(0, LIMIT);
}

const viewSuggestions = (text: string, prefix = ""): Suggestion[] =>
  match([...views], text, (view) => view).map((view) => ({
    line: prefix + view,
    hint: "view",
    action: { type: "open", to: `/${view}` },
  }));

export const COMMANDS: Command[] = [
  {
    name: "note",
    argument: "[text]",
    hint: "write a note",
    action: { type: "note", text: "" },
    complete: (text) => [
      { line: `note ${text}`, hint: "save this note", action: { type: "note", text } },
    ],
  },
  {
    name: "todo",
    argument: "<text>",
    hint: "add a todo",
    complete: (text) => [
      { line: `todo ${text}`, hint: "add this todo", action: { type: "todo", text } },
    ],
  },
  {
    name: "find",
    argument: "<text>",
    hint: "search all notes",
    complete: (text, { notes }) => {
      const count = matchNotes(notes, text).length;
      return [
        {
          line: `find ${text}`,
          hint: `${count} ${count === 1 ? "note" : "notes"}`,
          action: { type: "open", to: `/notes?q=${encodeURIComponent(text)}` },
        },
      ];
    },
  },
  {
    name: "open",
    argument: "<note title>",
    hint: "open a note",
    complete: (text, { notes }) =>
      match(
        notes.filter((note) => !note.sync),
        text,
        (note) => note.title
      ).map((note) => ({
        line: `open ${note.title}`,
        hint: "note",
        action: { type: "open", to: notesPath(undefined, note._id) },
      })),
  },
  {
    name: "section",
    argument: "<name>",
    hint: "show a section",
    complete: (text, { sections }) =>
      match(sections, text, (section) => section.title).map(({ _id, title }) => ({
        line: `section ${title}`,
        hint: "section",
        action: { type: "open", to: notesPath(_id) },
      })),
  },
  {
    name: "vault",
    argument: "<path>",
    hint: "open a vault file",
    action: { type: "open", to: "/vault" },
    complete: (text, { files }) =>
      match(files, text, (file) => file.path).map(({ path }) => ({
        line: `vault ${path}`,
        hint: "vault",
        action: { type: "open", to: vaultPath(path) },
      })),
  },
  {
    name: "go",
    argument: "<view>",
    hint: "open a view",
    complete: (text) => viewSuggestions(text, "go "),
  },
  {
    name: "theme",
    argument: "dark|light",
    hint: "change the colors",
    complete: (text) =>
      match(["dark", "light"] as const, text, (theme) => theme).map((theme) => ({
        line: `theme ${theme}`,
        hint: "theme",
        action: { type: "theme", theme },
      })),
  },
  { name: "sync", hint: "fetch everything again", action: { type: "sync" } },
  { name: "help", hint: "keys and commands", action: { type: "help" } },
  { name: "logout", hint: "sign out on this device", action: { type: "logout" } },
];

/** What the typed line can become, or why it cannot run. */
export function suggest(
  input: string,
  data: CommandData
): { suggestions: Suggestion[]; problem?: string } {
  const line = input.replace(/^[\s:]+/, "");
  const [, name, space, rest] = /^(\S*)(\s*)([\s\S]*)$/.exec(line)!;
  const command = COMMANDS.find((c) => c.name === name.toLowerCase());
  const argument = rest.trim();

  if (command && argument) {
    const suggestions = command.complete?.(argument, data) ?? [];
    if (suggestions.length) return { suggestions };
    return {
      suggestions,
      problem: command.complete
        ? `${name}: nothing matches “${argument}”`
        : `${name} takes no argument`,
    };
  }
  if (command && space) {
    // Offer the choices at once when there are few enough to read.
    const choices = command.argument?.startsWith("<text") ? [] : command.complete?.("", data);
    if (choices?.length && name !== "note") return { suggestions: choices };
  }

  // An empty line lists every command.
  const found = name ? match(COMMANDS, name, (c) => c.name) : COMMANDS;
  const names = found.map(({ name, argument, hint, action }) => ({
    line: name,
    hint: argument ? `${argument} · ${hint}` : hint,
    action,
  }));
  const suggestions = name ? [...names, ...viewSuggestions(name)] : names;
  // An exact name is meant as typed, for example "todo" and "todos".
  const exact = suggestions.findIndex((s) => s.line === name.toLowerCase());
  if (exact > 0) suggestions.unshift(...suggestions.splice(exact, 1));
  return suggestions.length
    ? { suggestions }
    : { suggestions, problem: `unknown command: ${name}` };
}
