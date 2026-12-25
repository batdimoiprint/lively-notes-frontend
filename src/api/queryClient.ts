import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24,
      staleTime: 0,
      retry: 2,
      refetchOnWindowFocus: true,
      // Try once even when the browser reports no network, then wait for the
      // connection instead of failing. Cached data stays on screen meanwhile.
      networkMode: "offlineFirst",
    },
    // Edits fail fast when offline so the UI can say so. Only creates are
    // queued, see lib/offlineQueue.ts.
    mutations: { networkMode: "always" },
  },
});
