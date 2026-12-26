import { get, set, del } from "idb-keyval";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

const WRITE_EVERY = 1000;
const READ_AGAIN_AFTER = 200;

/**
 * Creates an Indexed DB persister
 * @see https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
 *
 * The cache changes many times a second while it loads, so changes are written
 * at most once a second, and at once when the app goes to the background.
 */
export function createIDBPersister(idbValidKey: IDBValidKey = "reactQuery") {
  let latest: PersistedClient | undefined;
  let timer: number | undefined;
  let lastWrite = 0;

  const write = async () => {
    window.clearTimeout(timer);
    timer = undefined;
    if (!latest) return;
    const client = latest;
    latest = undefined;
    lastWrite = Date.now();
    await set(idbValidKey, client);
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void write();
  });

  return {
    persistClient: (client: PersistedClient) => {
      latest = client;
      timer ??= window.setTimeout(write, Math.max(0, lastWrite + WRITE_EVERY - Date.now()));
    },
    // When this fails, everything stored is deleted, notes that were not sent yet
    // included, so one failed read is not enough. A browser that cuts the
    // connection reports that a moment later, and only then a new one is opened.
    restoreClient: async () => {
      try {
        return await get<PersistedClient>(idbValidKey);
      } catch {
        await new Promise((resolve) => setTimeout(resolve, READ_AGAIN_AFTER));
        return await get<PersistedClient>(idbValidKey);
      }
    },
    removeClient: async () => {
      await del(idbValidKey);
    },
  } satisfies Persister;
}
