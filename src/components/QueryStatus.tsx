import type { UseQueryResult } from "@tanstack/react-query";
import { errorMessage } from "@/lib/httpErrors";

type Status = Pick<UseQueryResult, "isPending" | "isPaused" | "error" | "refetch" | "data">;
export default function QueryStatus({ query, label }: { query: Status; label: string }) {
  const { isPending, isPaused, error, refetch, data } = query;
  if (isPaused || error)
    return (
      <div
        role="status"
        className="text-warning flex flex-wrap items-center justify-between gap-1 px-3 py-1 text-xs [overflow-wrap:anywhere]"
      >
        <span>
          {data
            ? `${label} may be out of date`
            : isPaused
              ? `offline · no cached ${label}`
              : errorMessage(error)}
        </span>
        <button className="action underline" onClick={() => void refetch()}>
          retry
        </button>
      </div>
    );
  return isPending && !data ? (
    <p className="muted px-4 py-3" role="status">
      loading {label}…
    </p>
  ) : null;
}
