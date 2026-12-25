import { get, set } from "idb-keyval";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { queryClient } from "@/api/queryClient";
import { restoreStoredCache } from "./storedCache";

vi.mock("idb-keyval", () => ({ get: vi.fn(), set: vi.fn(), del: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers();
  queryClient.clear();
  vi.mocked(set).mockClear();
});
afterEach(() => {
  vi.useRealTimers();
});

const stored = (notes: string[]) => ({
  buster: "1",
  timestamp: Date.now(),
  clientState: {
    mutations: [],
    queries: [
      {
        queryKey: ["notes"],
        queryHash: '["notes"]',
        state: { data: notes, dataUpdatedAt: Date.now(), status: "success", fetchStatus: "idle" },
      },
    ],
  },
});

it("has the stored notes ready when it resolves", async () => {
  vi.mocked(get).mockResolvedValue(stored(["from this device"]));
  await restoreStoredCache();
  expect(queryClient.getQueryData(["notes"])).toEqual(["from this device"]);
});

it("starts empty when the storage cannot be read, and still stores changes", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.mocked(get).mockRejectedValue(new Error("storage is broken"));
  await restoreStoredCache();

  queryClient.setQueryData(["notes"], ["new"]);
  await vi.advanceTimersByTimeAsync(1500);
  const [, client] = vi.mocked(set).mock.lastCall!;
  expect(client.clientState.queries[0].state.data).toEqual(["new"]);
});
