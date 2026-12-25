import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { searchByColor } from "@/api/post";
import QueryStatus from "@/components/QueryStatus";
import { squareUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";
import PhotoDialog from "./PhotoDialog";

const PAGE_SIZE = 20;

const PRESETS = [
  { name: "green", hex: "#22c55e" },
  { name: "forest", hex: "#15803d" },
  { name: "pink", hex: "#ec4899" },
  { name: "blue", hex: "#3b82f6" },
  { name: "red", hex: "#ef4444" },
  { name: "yellow", hex: "#eab308" },
  { name: "purple", hex: "#a855f7" },
  { name: "black", hex: "#18181b" },
  { name: "white", hex: "#f4f4f5" },
];

/** The typed color as `#rrggbb`, if it is one. */
function readHex(text: string) {
  const hex = `#${text.trim().replace(/^#/, "").toLowerCase()}`;
  return /^#[\da-f]{6}$/.test(hex) ? hex : undefined;
}

export default function ColorSearch() {
  const [text, setText] = useState(PRESETS[0].hex);
  const [search, setSearch] = useState<{ hex: string; page: number }>();
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const hex = readHex(text);

  const query = useQuery({
    queryKey: ["colorSearch", search],
    queryFn: () => searchByColor(search!.hex.slice(1), search!.page, PAGE_SIZE),
    enabled: !!search,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const { data, isPlaceholderData } = query;
  const photos = useMemo(
    () =>
      (data?.images ?? []).map(({ secure_url, ownerUsername, postUrl }) => ({
        url: secure_url,
        owner: ownerUsername,
        link: postUrl,
      })),
    [data]
  );

  function find(hex: string) {
    setText(hex);
    setSearch({ hex, page: 1 });
  }
  const turn = (by: number) => setSearch((prev) => prev && { ...prev, page: prev.page + by });

  return (
    <>
      <form
        className="line flex-wrap py-1.5 pl-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (hex) find(hex);
        }}
      >
        <input
          type="color"
          aria-label="pick a color"
          className="h-9 w-11 cursor-pointer bg-transparent"
          value={hex ?? PRESETS[0].hex}
          onChange={(event) => setText(event.target.value)}
        />
        <input
          aria-label="hex color"
          className="field w-26"
          spellCheck={false}
          autoCapitalize="none"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <button className="action text-primary" disabled={!hex}>
          <Search size={16} />
          search
        </button>
        <div className="flex flex-wrap gap-0.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              aria-label={`search ${preset.name}`}
              aria-pressed={search?.hex === preset.hex}
              className="action aria-pressed:bg-accent grid size-8 min-h-8 place-items-center px-0"
              onClick={() => find(preset.hex)}
            >
              <span
                className="border-input size-4 rounded-full border"
                style={{ background: preset.hex }}
              />
            </button>
          ))}
        </div>
      </form>
      {search && <QueryStatus query={query} label="photos" />}
      {data && search && (
        <div className="line muted min-h-10 pl-4 text-xs">
          <span role="status" className="mr-auto flex items-center gap-2">
            <span className="size-3 rounded-full" style={{ background: search.hex }} />
            {data.total} {data.total === 1 ? "photo" : "photos"}
          </span>
          {data.totalPages > 1 && (
            <>
              <button
                className="action icon"
                aria-label="previous page"
                disabled={search.page <= 1 || isPlaceholderData}
                onClick={() => turn(-1)}
              >
                <ChevronLeft size={17} />
              </button>
              <span className="tabular-nums">
                {search.page} / {data.totalPages}
              </span>
              <button
                className="action icon"
                aria-label="next page"
                disabled={search.page >= data.totalPages || isPlaceholderData}
                onClick={() => turn(1)}
              >
                <ChevronRight size={17} />
              </button>
            </>
          )}
        </div>
      )}
      <div className="scroll p-3">
        <div
          className={cn(
            "grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-2 transition-opacity",
            isPlaceholderData && "opacity-50"
          )}
        >
          {data?.images.map((image, position) => (
            <button
              key={`${image.postUrl} ${image.public_id}`}
              className="entry group bg-secondary relative aspect-square overflow-hidden rounded-md"
              aria-label={`open photo by ${image.ownerUsername}, ${Math.round(image.score * 100)}% match`}
              onClick={() => {
                setIndex(position);
                setOpen(true);
              }}
            >
              <img
                src={squareUrl(image.secure_url)}
                alt=""
                loading="lazy"
                className="size-full object-cover"
              />
              <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-black/65 px-2 py-0.5 text-xs text-white">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: image.matchedColor }}
                />
                <span className="truncate">@{image.ownerUsername}</span>
                <span className="ml-auto">{Math.round(image.score * 100)}%</span>
              </span>
            </button>
          ))}
        </div>
        {!search && <div className="empty">pick a color to find photos with it</div>}
        {data && !data.images.length && <div className="empty">no photos with this color</div>}
      </div>
      <PhotoDialog
        photos={photos}
        index={index}
        onIndex={setIndex}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}
