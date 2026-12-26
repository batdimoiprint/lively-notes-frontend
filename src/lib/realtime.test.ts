import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as auth from "@/api/auth";
import { queryClient } from "@/api/queryClient";
import { startRealtime, useConnection } from "./realtime";

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  url: string;
  constructor(url: string) {
    this.url = url;
    FakeSocket.all.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

const status = () => useConnection.getState().status;
const last = () => FakeSocket.all[FakeSocket.all.length - 1];
let stop: () => void;
let refetched: unknown[];

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal("WebSocket", FakeSocket);
  FakeSocket.all = [];
  refetched = [];
  vi.spyOn(auth, "getSocketTicket").mockResolvedValue({ ticket: "a b", url: null });
  vi.spyOn(queryClient, "invalidateQueries").mockImplementation(async (filters) => {
    refetched.push(filters?.queryKey?.[0]);
  });
  stop = startRealtime();
  await vi.advanceTimersByTimeAsync(0);
});
afterEach(() => {
  stop();
  queryClient.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("connects with a ticket and refetches what an event touches", () => {
  expect(last().url).toBe("ws://localhost:3000/ws?ticket=a%20b");
  expect(status()).toBe("connecting");
  last().open();
  expect(status()).toBe("live");
  expect(refetched).toContain("todos");
  // A list that two kinds of events touch is still fetched once.
  expect(refetched).toHaveLength(new Set(refetched).size);

  refetched = [];
  last().onmessage?.({ data: '{"type":"sync","domain":"notes","action":"update"}' });
  expect(refetched).toEqual(["notes", "sections"]);
  last().onmessage?.({ data: '{"type":"sync","domain":"from-the-future"}' });
  expect(refetched).toHaveLength(2);
});

it("reconnects after a drop and reports an outage only when that fails", async () => {
  last().open();
  last().close();
  expect(status()).toBe("connecting");
  await vi.advanceTimersByTimeAsync(1000);
  expect(FakeSocket.all).toHaveLength(2);

  last().close();
  expect(status()).toBe("offline");
  await vi.advanceTimersByTimeAsync(2000);
  last().open();
  expect(status()).toBe("live");
});

it("reconnects at once when a request gets through, but not for cached data", async () => {
  for (let i = 0; i < 6; i++) {
    last().close();
    await vi.advanceTimersByTimeAsync(30_000);
  }
  last().close();
  const { length } = FakeSocket.all;
  queryClient.setQueryData(["todos"], []);
  await vi.advanceTimersByTimeAsync(100);
  expect(FakeSocket.all).toHaveLength(length);

  await Promise.all(
    ["a", "b"].map((key) => queryClient.fetchQuery({ queryKey: [key], queryFn: () => key }))
  );
  await vi.advanceTimersByTimeAsync(0);
  expect(FakeSocket.all).toHaveLength(length + 1);
  last().open();
  expect(status()).toBe("live");
});

it("replaces a socket that stops answering", async () => {
  last().open();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(last().sent).toEqual(['{"action":"ping"}']);
  last().onmessage?.({ data: '{"type":"pong"}' });
  await vi.advanceTimersByTimeAsync(60_000);
  expect(last().sent).toHaveLength(2);

  await vi.advanceTimersByTimeAsync(11_000);
  expect(FakeSocket.all).toHaveLength(2);
});

it("stops for good", async () => {
  last().open();
  stop();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(FakeSocket.all).toHaveLength(1);
});
