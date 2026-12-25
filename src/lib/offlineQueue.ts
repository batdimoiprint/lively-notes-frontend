import type { Mutation, MutationObserverOptions } from "@tanstack/react-query";
import { queryClient } from "@/api/queryClient";
import { isNetworkError } from "./httpErrors";

// New notes and todos are the only writes that wait for a connection. They
// carry an id made on this device, so sending one twice stores it once.

export const CREATE_NOTE = ["notes", "create"] as const;
export const CREATE_TODO = ["todos", "create"] as const;

/** Mutation defaults shared by every queued create. */
export const queuedCreate = {
  networkMode: "offlineFirst",
  retry: (_failures: number, error: Error) => isNetworkError(error),
  retryDelay: (failures: number) => Math.min(1000 * 2 ** failures, 10_000),
  // One at a time, in the order they were written.
  scope: { id: "creates" },
  // Keep failed creates until they are sent or discarded.
  gcTime: Infinity,
} satisfies MutationObserverOptions<unknown, Error, never>;

/** True for a create the server has not confirmed, including failed ones. */
export function isUnsentCreate(mutation: Mutation<unknown, Error, unknown>): boolean {
  return (
    mutation.options.mutationKey?.[1] === "create" &&
    (mutation.state.status === "pending" || mutation.state.status === "error")
  );
}

function unsentCreates() {
  return queryClient.getMutationCache().findAll({ predicate: isUnsentCreate });
}

/** Sends creates left over from an earlier visit, an expired session, or a failure. */
export function resumeCreates() {
  for (const mutation of unsentCreates()) {
    // continue() also starts a restored create, and leaves a running one alone.
    const sent =
      mutation.state.status === "error"
        ? mutation.execute(mutation.state.variables)
        : mutation.continue();
    void sent.catch(() => undefined);
  }
}

export function discardCreate(id: string) {
  const cache = queryClient.getMutationCache();
  for (const mutation of unsentCreates()) {
    if ((mutation.state.variables as { _id: string })._id === id) cache.remove(mutation);
  }
}
