import { expect, it } from "vitest";
import {
  findRelativeLink,
  findWikilink,
  linkWikilinks,
  splitFrontMatter,
  vaultTree,
  type MarkdownNode,
} from "./vaultLinks";

const files = [
  "index.md",
  "work/index.md",
  "work/plan 2.md",
  "work/deep/plan 10.md",
  "home/Garden.md",
].map((path) => ({ path, size: 1, updatedAt: "2026-12-26T00:00:00.000Z" }));

it("separates front matter only at the start of a note", () => {
  expect(splitFrontMatter("---\ntags: a\n---\n# Title\n---\n")).toEqual({
    frontMatter: "tags: a",
    body: "# Title\n---\n",
  });
  expect(splitFrontMatter("# Title\n---\na: b\n---")).toEqual({
    frontMatter: "",
    body: "# Title\n---\na: b\n---",
  });
});

it.each([
  ["garden", "index.md", "home/Garden.md"],
  ["work/index", "home/Garden.md", "work/index.md"],
  // The exact path wins, then the same folder.
  ["index", "work/plan 2.md", "index.md"],
  ["plan 10.md", "index.md", "work/deep/plan 10.md"],
  ["plan", "index.md", undefined],
])("finds the file for [[%s]] in %s", (target, from, path) => {
  expect(findWikilink(target, from, files)).toBe(path);
});

it.each([
  ["plan%202.md", "work/index.md", "work/plan 2.md"],
  ["../home/Garden.md#beds", "work/index.md", "home/Garden.md"],
  ["../missing.md", "work/index.md", undefined],
  ["https://example.com/index.md", "work/index.md", undefined],
  ["%E0%A4%A", "work/index.md", undefined],
])("resolves the link %s in %s", (href, from, path) => {
  expect(findRelativeLink(href, from, files)).toBe(path);
});

it("links known wikilinks and keeps the rest as text", () => {
  const tree: MarkdownNode = {
    type: "root",
    children: [
      { type: "inlineCode", value: "[[plan]]" },
      { type: "text", value: "see [[plan|the plan]], [[plan#week 1]] and [[gone]]." },
    ],
  };
  linkWikilinks(tree, (target, heading) => (target === "plan" ? `/plan#${heading}` : undefined));
  expect(tree.children).toEqual([
    { type: "inlineCode", value: "[[plan]]" },
    { type: "text", value: "see " },
    { type: "link", url: "/plan#", children: [{ type: "text", value: "the plan" }] },
    { type: "text", value: ", " },
    { type: "link", url: "/plan#week 1", children: [{ type: "text", value: "plan › week 1" }] },
    { type: "text", value: " and " },
    { type: "text", value: "gone" },
    { type: "text", value: "." },
  ]);
});

it("nests files in folders, sorted by name", () => {
  const { folders, files: top } = vaultTree(files);
  expect(top.map((f) => f.path)).toEqual(["index.md"]);
  expect(folders.map((f) => f.path)).toEqual(["home/", "work/"]);
  expect(folders[1].files.map((f) => f.path)).toEqual(["work/index.md", "work/plan 2.md"]);
  expect(folders[1].folders[0]).toMatchObject({ name: "deep", path: "work/deep/" });
});
