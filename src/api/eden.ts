import { useMutation, useQuery } from "@tanstack/react-query";
import { useOptimisticList } from "@/lib/optimistic";
import api from "./axiosInstance";
import { queryClient } from "./queryClient";

const EDEN_KEY = ["edenEntries"];
/** Where the notebook was kept before it had an API. */
const LOCAL_KEY = "eden_notebook_entries_v1";
const IMPORT_LIMIT = 100;

export interface EdenFields {
  title: string;
  /** `YYYY-MM-DD` */
  date: string;
  whatIdidLastWorkday: string;
  whatIWillDoToday: string;
  blockers: string;
  notes: string;
}

export interface EdenEntry extends EdenFields {
  _id: string;
  /** The text an entry was imported with. The first edit removes it. */
  rawContent?: string;
  createdAt: string;
  updatedAt: string;
}

type EdenChange = Partial<EdenFields> & { _id: string };

async function getEntries() {
  return (await api.get<EdenEntry[]>("/api/eden")).data;
}

async function postEntry(entry: EdenFields & { _id: string }) {
  return (await api.post<EdenEntry>("/api/eden", entry)).data;
}

async function patchEntry(change: EdenChange) {
  await api.patch("/api/eden", change);
}

async function deleteEntry(id: string) {
  await api.delete("/api/eden", { data: { _id: id } });
}

/** Moves the entries that this browser kept to the server. Returns how many were new. */
export async function importLocalEntries() {
  const stored = localStorage.getItem(LOCAL_KEY);
  if (!stored) return 0;
  const entries = (JSON.parse(stored) as { id: string }[]).map(({ id, ...entry }) => ({
    _id: id,
    ...entry,
  }));
  let imported = 0;
  for (let start = 0; start < entries.length; start += IMPORT_LIMIT) {
    const { data } = await api.post<{ importedCount: number }>("/api/eden/import", {
      entries: entries.slice(start, start + IMPORT_LIMIT),
    });
    imported += data.importedCount;
  }
  localStorage.removeItem(LOCAL_KEY);
  await queryClient.invalidateQueries({ queryKey: EDEN_KEY });
  return imported;
}

export function useEdenEntries() {
  return useQuery({ queryKey: EDEN_KEY, queryFn: getEntries });
}

export function useCreateEdenEntry() {
  return useMutation({
    mutationFn: postEntry,
    onSuccess: (created) => {
      queryClient.setQueryData<EdenEntry[]>(EDEN_KEY, (entries) =>
        entries?.some(({ _id }) => _id === created._id) ? entries : [created, ...(entries ?? [])]
      );
      void queryClient.invalidateQueries({ queryKey: EDEN_KEY });
    },
  });
}

export function useUpdateEdenEntry() {
  return useOptimisticList<EdenEntry, EdenChange>(EDEN_KEY, patchEntry, (entries, change) =>
    entries.map((entry) =>
      entry._id === change._id ? { ...entry, ...change, rawContent: undefined } : entry
    )
  );
}

export function useDeleteEdenEntry() {
  return useOptimisticList<EdenEntry, string>(EDEN_KEY, deleteEntry, (entries, id) =>
    entries.filter((entry) => entry._id !== id)
  );
}
