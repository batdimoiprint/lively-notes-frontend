import { defaultShouldDehydrateQuery, type DehydrateOptions } from "@tanstack/react-query";
import {
  persistQueryClientRestore,
  persistQueryClientSubscribe,
} from "@tanstack/react-query-persist-client";
import { queryClient } from "@/api/queryClient";
import { createIDBPersister } from "./idbPersister";
import { isUnsentCreate, resumeCreates } from "./offlineQueue";
import { AUTH_KEY } from "./session";

/** Not stored: the session, a large sound file, and the state of the device itself. */
const NOT_STORED: string[] = [AUTH_KEY[0], "pomodoroSound", "pushState"];

const options = {
  queryClient,
  persister: createIDBPersister(),
  // Changing the buster or letting the cache expire deletes everything stored
  // on the device, notes that were not sent yet included.
  buster: "1",
  maxAge: Infinity,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      !NOT_STORED.includes(String(query.queryKey[0])) && defaultShouldDehydrateQuery(query),
    shouldDehydrateMutation: isUnsentCreate,
  } satisfies DehydrateOptions,
};

/**
 * Loads what this device has stored, then keeps the stored copy up to date.
 * Runs before the first render, so that one already shows the notes. Rendering
 * an empty app first and filling it afterwards takes twice the work.
 */
export async function restoreStoredCache() {
  try {
    await persistQueryClientRestore(options);
    resumeCreates();
  } catch (error) {
    console.error("The stored data could not be read:", error);
  }
  persistQueryClientSubscribe(options);
}
