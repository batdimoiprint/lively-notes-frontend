import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, Shuffle } from "lucide-react";
import { toast } from "sonner";
import { createIgUsername } from "@/api/igUsername";
import { POSTS_KEY, runActorForUsername, useIdolPosts, type IGPost } from "@/api/post";
import { queryClient } from "@/api/queryClient";
import QueryStatus from "@/components/QueryStatus";
import { errorMessage, httpStatus } from "@/lib/httpErrors";
import { reportError } from "@/lib/interface";
import PostCard from "./PostCard";

const NO_POSTS: IGPost[] = [];
const SHUFFLE_EVERY = 10 * 60 * 1000;

async function follow(username: string) {
  try {
    await createIgUsername(username);
  } catch (error) {
    // It is on the list already. An earlier fetch of its posts may have failed.
    if (httpStatus(error) !== 409) throw error;
  }
  try {
    await runActorForUsername(username);
    return `posts of @${username} added`;
  } catch (error) {
    // The gateway gives up before a long fetch ends. The posts arrive by themselves.
    if ([502, 503, 504].includes(httpStatus(error) ?? 0))
      return `@${username} added, its posts show up here when they are ready`;
    throw new Error(
      `@${username} is on your list, but its posts did not arrive: ${errorMessage(error)} Add it again to retry.`
    );
  }
}

function AddAccount() {
  const [name, setName] = useState("");
  const username = name.trim().replace(/^@/, "").toLowerCase();
  const add = useMutation({
    mutationFn: follow,
    onError: reportError,
    onSuccess: (message) => {
      setName("");
      toast.success(message);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: POSTS_KEY }),
  });
  return (
    <form
      className="flex min-w-0 flex-1 items-center"
      onSubmit={(event) => {
        event.preventDefault();
        if (username && !add.isPending) add.mutate(username);
      }}
    >
      <input
        className="min-h-10 min-w-0 flex-1 rounded-sm px-1"
        aria-label="instagram account"
        placeholder="add an instagram account"
        autoCapitalize="none"
        autoCorrect="off"
        value={name}
        disabled={add.isPending}
        onChange={(event) => setName(event.target.value)}
      />
      {add.isPending ? (
        <span role="status" className="muted px-2 text-xs">
          fetching…
        </span>
      ) : (
        <button className="action icon text-primary" aria-label="add account" disabled={!username}>
          <Plus size={19} />
        </button>
      )}
    </form>
  );
}

/** The newest post of every followed account, in a random order. */
export default function Posts() {
  const query = useIdolPosts();
  const posts = query.data ?? NO_POSTS;
  // One random number per post. New numbers give a new order.
  const [order, setOrder] = useState(() => new Map<string, number>());
  const shuffled = useMemo(() => {
    for (const { _id } of posts) if (!order.has(_id)) order.set(_id, Math.random());
    return [...posts].sort((a, b) => order.get(a._id)! - order.get(b._id)!);
  }, [posts, order]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.querySelector("[role=dialog]")) setOrder(new Map());
    }, SHUFFLE_EVERY);
    return () => clearInterval(timer);
  }, []);

  return (
    <>
      <div className="line gap-0 pr-1 pl-3">
        <AddAccount />
        <button
          className="action icon"
          aria-label="shuffle posts"
          title="shuffle"
          onClick={() => setOrder(new Map())}
        >
          <Shuffle size={16} />
        </button>
      </div>
      <QueryStatus query={query} label="posts" />
      <div className="scroll p-3">
        <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
          {shuffled.map((post) => (
            // A new order also shows another photo of each post.
            <PostCard key={order.get(post._id)} post={post} />
          ))}
        </div>
        {query.data && !posts.length && <div className="empty">no posts yet</div>}
      </div>
    </>
  );
}
