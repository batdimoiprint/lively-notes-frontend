import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/react";
import {
  editorMarkdown,
  markdownEditorExtensions,
  needsSourceEditor,
  previewText,
} from "@/lib/markdownEditorExtensions";

function roundTrip(markdown: string) {
  const editor = new Editor({
    extensions: markdownEditorExtensions(),
    content: markdown,
    contentType: "markdown",
  });
  const out = editorMarkdown(editor);
  editor.destroy();
  return out;
}

describe("markdown editor round-trip", () => {
  it("keeps single line breaks from legacy plain-text notes", () => {
    const out = roundTrip("buy milk\ncall mom\nfix bike");
    // Each line must remain on its own line (as a markdown hard break).
    expect(out.split("\n").map((l) => l.replace(/(\\| {2})$/, ""))).toEqual([
      "buy milk",
      "call mom",
      "fix bike",
    ]);
  });

  it("keeps paragraphs, lists, checklists and formatting", () => {
    const md = "# Title\n\n**bold** and *italic*\n\n- one\n- two\n\n- [ ] todo\n- [x] done";
    const out = roundTrip(md);
    expect(out).toContain("# Title");
    expect(out).toContain("**bold**");
    expect(out).toContain("- one");
    expect(out).toContain("- [ ] todo");
    expect(out).toContain("- [x] done");
  });

  it("is stable across repeated saves", () => {
    const once = roundTrip("line a\nline b\n\n- item");
    expect(roundTrip(once)).toBe(once);
  });

  it("keeps images and tables, and does not grow tables on each save", () => {
    const image = "![alt](https://example.com/a.png)";
    expect(roundTrip(image)).toBe(image);

    const once = roundTrip("Prices\n\n| item | cost |\n| :--- | ---: |\n| milk | `1|2` |\n\nEnd");
    expect(once).toMatch(/\| item +\| cost +\|/);
    expect(once).toMatch(/\| milk +\| `1\\\|2` +\|/);
    expect(once).toContain("End");
    expect(roundTrip(once)).toBe(once);
  });

  it("keeps plain URLs and email addresses plain", () => {
    const md = "see https://example.com/a_b?c=d&e=f, or me@example.com.";
    expect(roundTrip(md)).toBe(md);
    const link = '[text](https://example.com "title")';
    expect(roundTrip(link)).toBe(link);
  });
});

describe("needsSourceEditor", () => {
  it.each([
    "<b>bold</b>",
    "a <!-- hidden --> b",
    "text[^1]\n\n[^1]: note",
    "see [[Other Note]]",
    "[text][1]\n\n[1]: https://example.com",
    "---\ntitle: a\n---\n\nbody",
  ])("is true for %j", (markdown) => {
    expect(needsSourceEditor(markdown)).toBe(true);
  });

  it.each([
    "# Title\n\n- [ ] todo\n\n---\n\n| a |\n| - |\n| 1 |",
    "`List<String>` and\n\n```html\n<b>x</b>\n```",
    "<https://example.com> and a < b, c > d, arr[0]",
  ])("is false for %j", (markdown) => {
    expect(needsSourceEditor(markdown)).toBe(false);
  });
});

describe("previewText", () => {
  it.each([
    ["- [x] Charger\n- [ ] Passport\n- Socks", "✓ Charger · Passport · Socks"],
    [
      "## Plan\n\n1. **Film** for the `old` camera\n2. ~~Oil~~",
      "Plan · Film for the old camera · Oil",
    ],
    ["> Nobody owns it.\n\n5 * 3 ** 2, a\\_b", "Nobody owns it. 5 * 3 ** 2, a_b"],
    ["", ""],
  ])("shows %j as %j", (markdown, shown) => {
    expect(previewText(markdown)).toBe(shown);
  });
});
