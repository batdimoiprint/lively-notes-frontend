import type { VaultFile } from "@/api/vault";

/** Separates the YAML block at the top of a note from its text. */
export function splitFrontMatter(content: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  return match
    ? { frontMatter: match[1].trim(), body: content.slice(match[0].length) }
    : { frontMatter: "", body: content };
}

const folderOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

/** The file a `[[name]]` or `[[folder/name]]` means, like Obsidian finds it. */
export function findWikilink(target: string, from: string, files: VaultFile[]) {
  const wanted = `/${target.trim().replace(/^\/|\.md$/gi, "")}.md`.toLowerCase();
  const matches = files
    .map((file) => file.path)
    .filter((path) => `/${path}`.toLowerCase().endsWith(wanted));
  const folder = folderOf(from);
  return (
    matches.find((path) => `/${path}`.toLowerCase() === wanted) ??
    matches.find((path) => folderOf(path) === folder) ??
    matches.sort((a, b) => a.length - b.length)[0]
  );
}

/** The vault file that a relative Markdown link points to. */
export function findRelativeLink(href: string, from: string, files: VaultFile[]) {
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(href)) return;
  let path: string;
  try {
    path = decodeURIComponent(new URL(href, `file:///${folderOf(from)}`).pathname.slice(1));
  } catch {
    return;
  }
  return files.find((file) => file.path === path || file.path === `${path}.md`)?.path;
}

export interface MarkdownNode {
  type: string;
  value?: string;
  url?: string;
  children?: MarkdownNode[];
}

const WIKILINK = /!?\[\[([^\][|#]*)(?:#([^\][|]*))?(?:\|([^\][]*))?\]\]/g;

/**
 * Turns `[[wikilinks]]` into links to `url(target, heading)`. A target that is
 * not in the vault becomes plain text. Code is left as it is.
 */
export function linkWikilinks(
  node: MarkdownNode,
  url: (target: string, heading: string) => string | undefined
) {
  if (!node.children || node.type === "link") return;
  node.children = node.children.flatMap((child) => {
    linkWikilinks(child, url);
    if (child.type !== "text" || !child.value?.includes("[[")) return child;
    const parts: MarkdownNode[] = [];
    let end = 0;
    for (const match of child.value.matchAll(WIKILINK)) {
      const [whole, target, heading = "", label] = match;
      const text = { type: "text", value: label || [target, heading].filter(Boolean).join(" › ") };
      const link = url(target, heading);
      if (match.index > end) {
        parts.push({ type: "text", value: child.value.slice(end, match.index) });
      }
      parts.push(link ? { type: "link", url: link, children: [text] } : text);
      end = match.index + whole.length;
    }
    if (end < child.value.length) parts.push({ type: "text", value: child.value.slice(end) });
    return parts;
  });
}

export interface Folder {
  name: string;
  path: string;
  folders: Folder[];
  files: VaultFile[];
}

/** Folders before files, both by name. */
export function vaultTree(files: VaultFile[]): Folder {
  const root: Folder = { name: "", path: "", folders: [], files: [] };
  const sorted = [...files].sort((a, b) =>
    a.path.localeCompare(b.path, undefined, { numeric: true })
  );
  for (const file of sorted) {
    let folder = root;
    for (const name of file.path.split("/").slice(0, -1)) {
      let next = folder.folders.find((f) => f.name === name);
      if (!next) {
        next = { name, path: `${folder.path}${name}/`, folders: [], files: [] };
        folder.folders.push(next);
      }
      folder = next;
    }
    folder.files.push(file);
  }
  return root;
}
