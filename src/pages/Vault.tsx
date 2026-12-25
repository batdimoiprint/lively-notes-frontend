import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookText, ChevronRight, FileText } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { useVaultDocument, useVaultFiles, type VaultFile } from "@/api/vault";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import SearchLine from "@/components/SearchLine";
import { useMediaQuery } from "@/hooks/use-media-query";
import { vaultPath } from "@/lib/interface";
import {
  findRelativeLink,
  findWikilink,
  linkWikilinks,
  splitFrontMatter,
  vaultTree,
  type Folder,
  type MarkdownNode,
} from "@/lib/vaultLinks";
import { cn } from "@/lib/utils";

const NO_FILES: VaultFile[] = [];
const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

interface OpenProps {
  current: string;
  onOpen: (path: string) => void;
}

function File({ path, current, onOpen, folder }: OpenProps & { path: string; folder?: boolean }) {
  const selected = path === current;
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (selected) row.current?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);
  return (
    <button
      ref={row}
      data-list-item
      data-selected={selected}
      aria-current={selected ? "true" : undefined}
      title={path}
      className="row flex min-h-9 w-full items-center gap-2 py-1.5 pr-3 pl-[calc(12px+var(--depth,0)*14px)] text-left"
      onClick={() => onOpen(path)}
    >
      <FileText size={15} className={selected ? "" : "muted"} />
      <span className="min-w-0">
        <span className="block truncate">{nameOf(path)}</span>
        {folder && path.includes("/") && (
          <span className="muted block truncate text-xs">
            {path.slice(0, path.lastIndexOf("/"))}
          </span>
        )}
      </span>
    </button>
  );
}

interface TreeProps extends OpenProps {
  folder: Folder;
  depth?: number;
  expanded: Set<string>;
  onToggle: (path: string) => void;
}

const Tree = memo(function Tree(props: TreeProps) {
  const { folder, depth = 0, expanded, onToggle, ...open } = props;
  return (
    <ul style={{ "--depth": depth } as React.CSSProperties}>
      {folder.folders.map(({ name, path, ...rest }) => {
        const isOpen = expanded.has(path);
        return (
          <li key={path}>
            <button
              data-list-item
              aria-expanded={isOpen}
              className="row flex min-h-9 w-full items-center gap-2 py-1.5 pr-3 pl-[calc(12px+var(--depth)*14px)] text-left"
              onClick={() => onToggle(path)}
            >
              <ChevronRight
                size={15}
                className={cn("muted transition-transform", isOpen && "rotate-90")}
              />
              <span className="truncate font-medium">{name}</span>
              <span className="muted ml-auto text-xs">{rest.files.length || ""}</span>
            </button>
            {isOpen && (
              <Tree
                {...open}
                folder={{ name, path, ...rest }}
                depth={depth + 1}
                expanded={expanded}
                onToggle={onToggle}
              />
            )}
          </li>
        );
      })}
      {folder.files.map(({ path }) => (
        <li key={path}>
          <File path={path} {...open} />
        </li>
      ))}
    </ul>
  );
});

const DocumentText = memo(function DocumentText({
  path,
  body,
  files,
}: {
  path: string;
  body: string;
  files: VaultFile[];
}) {
  const [plugins, components] = useMemo(() => {
    const wikilinks = () => (tree: MarkdownNode) =>
      linkWikilinks(tree, (target, heading) => {
        const file = target ? findWikilink(target, path, files) : path;
        return file && vaultPath(file) + (heading && `#${encodeURIComponent(heading)}`);
      });
    const link: Components["a"] = ({ href = "", children }) => {
      if (href.startsWith("/vault/")) return <Link to={href}>{children}</Link>;
      if (/^(https?|mailto):/i.test(href))
        return (
          <a href={href} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      const file = findRelativeLink(href, path, files);
      return file ? <Link to={vaultPath(file)}>{children}</Link> : <span>{children}</span>;
    };
    return [[remarkGfm, remarkBreaks, wikilinks], { a: link, img: () => null }] as const;
  }, [path, files]);
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[...plugins]} components={components}>
        {body}
      </ReactMarkdown>
    </div>
  );
});

function Document({ path, files, close }: { path: string; files: VaultFile[]; close: () => void }) {
  const query = useVaultDocument(path);
  const content = query.data?.content;
  const { hash } = useLocation();
  const text = useRef<HTMLDivElement>(null);
  const { frontMatter, body } = useMemo(() => splitFrontMatter(content ?? ""), [content]);

  useEffect(() => {
    if (content === undefined) return;
    const heading = decodeURIComponent(hash.slice(1)).toLowerCase();
    const target = [...text.current!.querySelectorAll("h1, h2, h3, h4, h5, h6")].find(
      (el) => heading && el.textContent?.trim().toLowerCase() === heading
    );
    if (target) target.scrollIntoView();
    else text.current?.scrollTo?.(0, 0);
  }, [content === undefined, path, hash]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="line pr-4">
        <button data-back className="action icon" aria-label="back to files" onClick={close}>
          <ArrowLeft size={18} />
        </button>
        <span className="min-w-0 flex-1 truncate" title={path}>
          <span className="muted">{path.slice(0, path.lastIndexOf("/") + 1)}</span>
          {nameOf(path)}
        </span>
        {query.data && (
          <time className="muted shrink-0 text-xs" dateTime={query.data.updatedAt}>
            {new Date(query.data.updatedAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </time>
        )}
      </div>
      <QueryStatus query={query} label="file" />
      <div ref={text} tabIndex={0} aria-label={path} className="scroll px-4 py-4 md:px-6">
        {content !== undefined && (
          <div key={path} className="entry mx-auto w-full max-w-[84ch] text-[15px]">
            {frontMatter && (
              <pre className="muted mb-5 border-l-2 pl-3 text-xs leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">
                {frontMatter}
              </pre>
            )}
            <DocumentText path={path} body={body} files={files} />
          </div>
        )}
      </div>
    </>
  );
}

export default function Vault() {
  const current = useParams()["*"] ?? "";
  const phone = !useMediaQuery("(min-width:768px)");
  const navigate = useNavigate();
  const { state } = useLocation();
  const query = useVaultFiles();
  const files = query.data ?? NO_FILES;
  const tree = useMemo(() => vaultTree(files), [files]);
  const [filter, setFilter] = useState("");
  const [expanded, setExpanded] = useState(() => new Set<string>());

  // Shows where the open file is, also when a link opened it.
  useEffect(() => {
    if (!current) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      for (let i = current.indexOf("/"); i >= 0; i = current.indexOf("/", i + 1))
        next.add(current.slice(0, i + 1));
      return next.size === prev.size ? prev : next;
    });
  }, [current]);

  const matches = useMemo(() => {
    const words = filter.toLowerCase().split(/\s+/).filter(Boolean);
    return files.filter(({ path }) => words.every((word) => path.toLowerCase().includes(word)));
  }, [files, filter]);

  const open = {
    current,
    onOpen: (path: string) => navigate(vaultPath(path), { state: { fromList: !current } }),
  };
  function toggle(path: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  }

  return (
    <>
      <Pane
        title="vault"
        main={!current}
        className={phone && current ? "hidden" : "md:w-[clamp(280px,26vw,400px)] md:flex-none"}
      >
        <SearchLine
          label="filter files"
          placeholder="filter by path"
          value={filter}
          onChange={setFilter}
          onEnter={() => filter.trim() && matches[0] && open.onOpen(matches[0].path)}
        >
          <span className="muted px-2 text-xs">{query.data && files.length}</span>
        </SearchLine>
        <QueryStatus query={query} label="files" />
        <div className="scroll py-1">
          {filter.trim() ? (
            <>
              <p role="status" className="muted px-4 py-1.5 text-xs">
                {matches.length} {matches.length === 1 ? "file" : "files"}
              </p>
              {matches.slice(0, 100).map(({ path }) => (
                <File key={path} path={path} folder {...open} />
              ))}
            </>
          ) : (
            <Tree folder={tree} expanded={expanded} onToggle={toggle} {...open} />
          )}
          {query.data && !files.length && <div className="empty">the vault is empty</div>}
        </div>
      </Pane>
      {(!phone || current) && (
        <Pane title="document" main={!!current}>
          {current ? (
            <Document
              path={current}
              files={files}
              close={() => (state?.fromList ? navigate(-1) : navigate("/vault", { replace: true }))}
            />
          ) : (
            <div className="muted flex flex-1 flex-col items-center justify-center gap-3">
              <BookText size={28} strokeWidth={1.4} />
              select a file to read
            </div>
          )}
        </Pane>
      )}
    </>
  );
}
