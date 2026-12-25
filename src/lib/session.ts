import { useQuery } from "@tanstack/react-query";
import { GetMe } from "@/api/auth";
import { queryClient } from "@/api/queryClient";
import { isAuthRejection } from "./httpErrors";

const SESSION_KEY = "lively-session";
export const AUTH_KEY = ["auth"] as const;

function hasSession(): boolean {
  return localStorage.getItem(SESSION_KEY) === "1";
}

export function startSession() {
  localStorage.setItem(SESSION_KEY, "1");
  queryClient.setQueryData(AUTH_KEY, "signed-in");
}

/** Forgets cached private data. Unsent notes, todos, and drafts are kept. */
export function endSession() {
  localStorage.removeItem(SESSION_KEY);
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== AUTH_KEY[0] });
  queryClient.setQueryData(AUTH_KEY, null);
}

export type SessionState = "checking" | "in" | "out";

/**
 * A device that has signed in before renders its cached data at once and
 * checks the session in the background, so the app also opens offline. Only a
 * rejection from the server signs it out; an outage does not.
 */
export function useSession(): SessionState {
  const { data, error, isPending } = useQuery({
    queryKey: AUTH_KEY,
    queryFn: GetMe,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  if (data) return "in";
  if (data === null || isAuthRejection(error)) return "out";
  if (hasSession()) return "in";
  return isPending ? "checking" : "out";
}
