import { dehydrate, hydrate, onlineManager } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import api from "@/api/axiosInstance";
import "@/api/notes";
import { queryClient } from "@/api/queryClient";
import { CREATE_NOTE, discardCreate, isUnsentCreate, resumeCreates } from "./offlineQueue";

const note = (_id: string) => ({ _id, title: _id, body: "", sectionId: "default" });
const cache = queryClient.getMutationCache();
const statuses = () => cache.getAll().map((mutation) => mutation.state.status);

function create(_id: string) {
  void cache
    .build(queryClient, { mutationKey: CREATE_NOTE })
    .execute(note(_id))
    .catch(() => undefined);
}

/** What closing the app and opening it again does. */
function reopen() {
  const stored = structuredClone(
    dehydrate(queryClient, { shouldDehydrateMutation: isUnsentCreate })
  );
  queryClient.clear();
  hydrate(queryClient, stored);
  resumeCreates();
}

beforeEach(() => {
  vi.useFakeTimers();
  onlineManager.setOnline(true);
});
afterEach(() => {
  queryClient.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("sends notes written offline after the app was closed, once and in order", async () => {
  onlineManager.setOnline(false);
  const post = vi.spyOn(api, "post").mockRejectedValue(new AxiosError("Network Error"));
  create("first");
  create("second");
  await vi.advanceTimersByTimeAsync(5000);
  expect(statuses()).toEqual(["pending", "pending"]);

  post.mockReset().mockImplementation(async (_url, body) => ({ data: body }));
  onlineManager.setOnline(true);
  reopen();
  await vi.advanceTimersByTimeAsync(5000);

  expect(post.mock.calls.map(([, body]) => (body as { _id: string })._id)).toEqual([
    "first",
    "second",
  ]);
  expect(statuses()).toEqual(["success", "success"]);
});

it("resumes a note whose request was running when the app closed", async () => {
  const post = vi.spyOn(api, "post").mockReturnValue(new Promise(() => undefined));
  create("cut off");
  await vi.advanceTimersByTimeAsync(0);
  expect(cache.getAll()[0].state.isPaused).toBe(false);

  post.mockReset().mockImplementation(async (_url, body) => ({ data: body }));
  reopen();
  await vi.advanceTimersByTimeAsync(0);
  expect(post).toHaveBeenCalledOnce();
  expect(statuses()).toEqual(["success"]);
});

it("keeps a refused note until it is sent again or discarded", async () => {
  const refused = new AxiosError("Forbidden");
  refused.response = { status: 403 } as AxiosError["response"];
  const post = vi.spyOn(api, "post").mockRejectedValue(refused);
  create("a");
  create("b");
  await vi.advanceTimersByTimeAsync(0);
  expect(statuses()).toEqual(["error", "error"]);

  discardCreate("a");
  post.mockReset().mockImplementation(async (_url, body) => ({ data: body }));
  resumeCreates();
  await vi.advanceTimersByTimeAsync(0);
  expect(post).toHaveBeenCalledOnce();
  expect(statuses()).toEqual(["success"]);
});
