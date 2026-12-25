import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Dices, Download, Heart, Trash2 } from "lucide-react";
import { deleteIgUsername, getIgUsernames } from "@/api/igUsername";
import { getRandomPostByUsername, POSTS_KEY, type IGPost } from "@/api/post";
import { queryClient } from "@/api/queryClient";
import { squareUrl } from "@/lib/cloudinary";
import { reportError } from "@/lib/interface";
import PhotoDialog from "./PhotoDialog";
import { useDownload } from "./useDownload";

/** Stops following the account and takes its posts away. */
async function unfollow(owner: string) {
  const accounts = await getIgUsernames();
  const account = accounts.find((a) => a.igUsername.toLowerCase() === owner.toLowerCase());
  if (!account) throw new Error(`@${owner} is not on your list.`);
  await deleteIgUsername(account.autoIncrement);
}

export default function PostCard({ post: newest }: { post: IGPost }) {
  // Another post of the same account, after a click on the dice.
  const [other, setOther] = useState<IGPost>();
  const post = other ?? newest;
  const { ownerUsername: owner, url: link, cloudinaryPics } = post;
  const photos = useMemo(
    () => cloudinaryPics.map(({ secure_url: url }) => ({ url, owner, link })),
    [cloudinaryPics, owner, link]
  );
  const [index, setIndex] = useState(() => Math.floor(Math.random() * photos.length));
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);
  const photo = photos[index];

  const download = useDownload();
  const random = useMutation({
    mutationFn: () => getRandomPostByUsername(owner),
    onError: reportError,
    onSuccess: (found) => {
      setOther(found);
      setIndex(0);
    },
  });
  const remove = useMutation({
    mutationFn: () => unfollow(owner),
    onError: reportError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: POSTS_KEY }),
  });

  function step(by: number) {
    const next = (index + by + photos.length) % photos.length;
    setIndex(next);
    // Have the one after it ready.
    new Image().src = squareUrl(photos[(next + by + photos.length) % photos.length].url);
  }

  return (
    <article aria-label={`post by ${owner}`} className="entry rounded-md border">
      <div className="bg-secondary relative aspect-square overflow-hidden rounded-t-md">
        {photo && (
          <>
            <img
              key={photo.url}
              src={squareUrl(photo.url)}
              alt=""
              loading="lazy"
              className="entry absolute inset-0 size-full object-cover"
            />
            <button
              className="absolute inset-0 cursor-zoom-in"
              aria-label={`open photo ${index + 1} of ${photos.length}`}
              onClick={() => setOpen(true)}
            />
          </>
        )}
        {photos.length > 1 && (
          <>
            {([-1, 1] as const).map((by) => {
              const Arrow = by < 0 ? ChevronLeft : ChevronRight;
              return (
                <button
                  key={by}
                  aria-label={by < 0 ? "previous photo" : "next photo"}
                  className={`absolute inset-y-0 flex w-1/4 items-center text-white drop-shadow-[0_0_3px_black] ${by < 0 ? "left-0" : "right-0 justify-end"}`}
                  onClick={() => step(by)}
                >
                  <Arrow size={22} />
                </button>
              );
            })}
            <span className="pointer-events-none absolute right-2 bottom-1 text-xs text-white tabular-nums drop-shadow-[0_0_3px_black]">
              {index + 1}/{photos.length}
            </span>
          </>
        )}
      </div>
      <div className="px-3 pt-2">
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary block truncate font-semibold"
        >
          @{owner}
        </a>
        <p className="muted line-clamp-2 min-h-10 text-[13px]" title={post.caption}>
          {post.caption}
        </p>
      </div>
      {asking ? (
        <div className="flex items-center justify-end gap-1 p-1 pl-3 text-[13px]">
          <span className="mr-auto">remove account?</span>
          <button className="action" onClick={() => setAsking(false)}>
            no
          </button>
          <button
            className="action text-destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            yes
          </button>
        </div>
      ) : (
        <div className="flex items-center p-1 pl-3">
          <span className="muted mr-auto flex items-center gap-1.5 text-xs">
            <Heart size={14} />
            {(post.likesCount ?? 0).toLocaleString()}
          </span>
          <button
            className="action icon"
            aria-label={`another post by ${owner}`}
            disabled={random.isPending}
            onClick={() => random.mutate()}
          >
            <Dices size={16} />
          </button>
          <button
            className="action icon"
            aria-label="download photo"
            disabled={!photo || download.isPending}
            onClick={() => download.mutate(photo)}
          >
            <Download size={16} />
          </button>
          <button
            className="action icon hover:text-destructive"
            aria-label={`remove ${owner}`}
            onClick={() => setAsking(true)}
          >
            <Trash2 size={15} />
          </button>
        </div>
      )}
      <PhotoDialog
        photos={photos}
        index={index}
        onIndex={setIndex}
        open={open}
        onOpenChange={setOpen}
      />
    </article>
  );
}
