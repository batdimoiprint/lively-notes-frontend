import { get, set, del } from "idb-keyval";
import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

const WRITE_EVERY = 1000;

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
    restoreClient: async () => {
      return await get<PersistedClient>(idbValidKey);
    },
    removeClient: async () => {
      await del(idbValidKey);
    },
  } satisfies Persister;
}
