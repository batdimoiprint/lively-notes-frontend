import { useState } from "react";
import { ChevronLeft, ChevronRight, Download, ExternalLink } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { useDownload, type Photo } from "./useDownload";

interface Props {
  photos: Photo[];
  index: number;
  onIndex: (index: number) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function PhotoDialog({ photos, index, onIndex, open, onOpenChange }: Props) {
  const download = useDownload();
  const [loaded, setLoaded] = useState<string>();
  const photo = photos[index];
  if (!photo) return null;
  const { url, owner, link } = photo;
  const step = (by: number) => onIndex((index + by + photos.length) % photos.length);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-[calc(var(--visible-height)-24px)] max-w-6xl flex-col gap-0 overflow-hidden p-0"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") step(-1);
          if (event.key === "ArrowRight") step(1);
        }}
      >
        <DialogTitle className="line pl-4 text-sm">@{owner}</DialogTitle>
        <div className="relative min-h-0 flex-1">
          {loaded !== url && (
            <p role="status" className="muted absolute inset-0 grid place-items-center">
              loading…
            </p>
          )}
          <img
            key={url}
            src={url}
            alt={`photo ${index + 1} by ${owner}`}
            onLoad={() => setLoaded(url)}
            className={cn(
              "absolute inset-0 size-full object-contain transition-opacity duration-200",
              loaded !== url && "opacity-0"
            )}
          />
        </div>
        <div className="line gap-1 border-t border-b-0">
          <button className="action icon" aria-label="previous photo" onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span className="muted text-xs tabular-nums">
            {index + 1} / {photos.length}
          </span>
          <button className="action icon mr-auto" aria-label="next photo" onClick={() => step(1)}>
            <ChevronRight size={18} />
          </button>
          <button
            className="action"
            disabled={download.isPending}
            onClick={() => download.mutate(photo)}
          >
            <Download size={16} />
            {download.isPending ? "downloading…" : "download"}
          </button>
          <a href={link} target="_blank" rel="noopener noreferrer" className="action">
            <ExternalLink size={16} />
            post
          </a>
        </div>
      </DialogContent>
    </Dialog>
  );
}
