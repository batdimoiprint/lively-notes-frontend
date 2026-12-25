import type { Editor } from "@tiptap/react";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { Markdown } from "@tiptap/markdown";
import StarterKit from "@tiptap/starter-kit";

// Extensions are shared with the round-trip test so it exercises the real config.
export const markdownEditorExtensions = (placeholder?: string) => [
  StarterKit.configure({
    link: { openOnClick: false, autolink: true },
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  // Without these two, opening and editing a note deletes its tables and images.
  TableKit,
  Image,
  Placeholder.configure({ placeholder }),
  // `breaks: true` turns a single newline into a hard break, which is how
  // plain-text notes written before markdown support were displayed.
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
];

/** Undoes the escaping the editor adds, for example `a\_b` and `&lt;`. */
export function unescapeMarkdown(text: string): string {
  return text
    .replace(/\\([!-/:-@[-`{-~])/g, "$1")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

const MARKS: [RegExp, string][] = [
  [/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[[xX]\][ \t]+/gm, "✓ "],
  [/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+(?:\[ \][ \t]+)?/gm, "· "],
  [/^[ \t]*(?:>[ \t]?|#{1,6}[ \t]+|```.*)/gm, ""],
  [/(\*\*|~~|`)(\S|\S.*?\S)\1/g, "$2"],
];

/** Markdown as one line of plain text, for lists of notes. */
export function previewText(markdown: string): string {
  const text = MARKS.reduce((text, [mark, shown]) => text.replace(mark, shown), markdown);
  return unescapeMarkdown(text).trim().replace(/\s+/g, " ").replace(/^· /, "");
}

const LINK = /\[([^\]\n]+)\]\((?:mailto:)?([^)\s]+)\)(?=[\s.,;:!?)]|$)/g;

/** The editor's content, with plain URLs kept plain instead of `[url](url)`. */
export function editorMarkdown(editor: Editor): string {
  return editor
    .getMarkdown()
    .replace(LINK, (link, text, url) => (unescapeMarkdown(text) === url ? url : link));
}

const CODE = /```[\s\S]*?(```|$)|`[^`\n]*`/g;
const SOURCE_ONLY = [
  /<\/?[a-z][a-z0-9-]*(\s[^>]*)?\/?>|<!--/i, // HTML
  /\[\^[^\]]+\]/, // footnotes
  /\[\[[^\]]+\]\]/, // wikilinks
  /^ {0,3}\[[^\]]+\]:\s/m, // reference links
  /^---\r?\n[\s\S]*?\r?\n---/, // front matter
];

/** True when the rich editor would lose or rewrite part of this Markdown. */
export function needsSourceEditor(markdown: string): boolean {
  const text = markdown.replace(CODE, "");
  return SOURCE_ONLY.some((pattern) => pattern.test(text));
}
