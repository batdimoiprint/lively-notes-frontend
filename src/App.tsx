import { defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { BrowserRouter } from "react-router-dom";
import { queryClient } from "@/api/queryClient";
import { createIDBPersister } from "@/lib/idbPersister";
import { isUnsentCreate, resumeCreates } from "@/lib/offlineQueue";
import { AUTH_KEY } from "@/lib/session";
import AppRoute from "./routes/routes";

/** Not stored: the session, a large sound file, and the state of the device itself. */
const NOT_STORED: string[] = [AUTH_KEY[0], "pomodoroSound", "pushState"];

const persistOptions = {
  persister: createIDBPersister(),
  // Changing the buster or letting the cache expire deletes everything stored
  // on the device, notes that were not sent yet included.
  buster: "1",
  maxAge: Infinity,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Parameters<typeof defaultShouldDehydrateQuery>[0]) =>
      !NOT_STORED.includes(String(query.queryKey[0])) && defaultShouldDehydrateQuery(query),
    shouldDehydrateMutation: isUnsentCreate,
  },
};

function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={resumeCreates}
    >
      <BrowserRouter>
        <AppRoute />
      </BrowserRouter>
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="top-left" />
    </PersistQueryClientProvider>
  );
}

export default App;
