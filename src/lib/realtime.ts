import type { QueryKey } from "@tanstack/react-query";
import { useEffect } from "react";
import { create } from "zustand";
import { getSocketTicket } from "@/api/auth";
import { queryClient } from "@/api/queryClient";
import { saveAllDrafts } from "./noteDrafts";
import { resumeCreates } from "./offlineQueue";

export type Connection = "connecting" | "live" | "offline";

/** State of the live connection, for the status line. */
export const useConnection = create<{ status: Connection }>(() => ({ status: "connecting" }));

const setStatus = (status: Connection) => useConnection.setState({ status });

// API Gateway closes a socket after ten silent minutes.
const PING_EVERY = 60_000;
const REPLY_WITHIN = 10_000;
const RETRY_AFTER = [1_000, 2_000, 5_000, 10_000, 30_000];

/** Cached queries that a change on the server makes stale, by event domain. */
const AFFECTED: Record<string, QueryKey[]> = {
  // Sections show note counts, and deleting a section moves its notes.
  notes: [["notes"], ["sections"]],
  sections: [["sections"], ["notes"]],
  todos: [["todos"]],
  calendarNotes: [["calendarNotes"]],
  jobApplications: [["jobApplications"]],
  settings: [["settings"]],
  igPosts: [["igIdolPosts"]],
  edenEntries: [["edenEntries"]],
};

function refetch(keys: QueryKey[] = []) {
  for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
}

/** Holds one socket open and returns a function that closes it for good. */
export function startRealtime() {
  let socket: WebSocket | undefined;
  let attempt = 0;
  let failures = 0;
  // One timer: the next ping, the wait for its reply, or the next attempt.
  let timer: number | undefined;

  const next = (delay: number, run: () => void) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(run, delay);
  };

  const disconnect = () => {
    window.clearTimeout(timer);
    attempt++;
    const closing = socket;
    socket = undefined;
    closing?.close();
  };

  const retry = () => {
    disconnect();
    // One quick reconnect after a drop is not worth reporting as an outage.
    setStatus(failures === 0 && navigator.onLine ? "connecting" : "offline");
    // A hidden app reconnects when it is opened again.
    if (!document.hidden) next(RETRY_AFTER[Math.min(failures, RETRY_AFTER.length - 1)], connect);
    failures++;
  };

  const ping = () => {
    if (socket?.readyState !== WebSocket.OPEN) return retry();
    socket.send('{"action":"ping"}');
    next(REPLY_WITHIN, retry);
  };

  async function connect() {
    disconnect();
    const current = attempt;
    try {
      const { ticket, url } = await getSocketTicket();
      if (current !== attempt) return;
      const base = url ?? `${window.location.origin.replace(/^http/, "ws")}/ws`;
      const opened = new WebSocket(`${base}?ticket=${encodeURIComponent(ticket)}`);
      socket = opened;
      next(REPLY_WITHIN, retry);

      opened.onopen = () => {
        if (socket !== opened) return;
        failures = 0;
        setStatus("live");
        next(PING_EVERY, ping);
        // Changes made while disconnected were never announced here.
        refetch(Object.values(AFFECTED).flat());
        resumeCreates();
        saveAllDrafts();
      };
      opened.onmessage = ({ data }) => {
        if (socket !== opened) return;
        next(PING_EVERY, ping);
        const event = JSON.parse(data);
        if (event.type === "sync") refetch(AFFECTED[event.domain]);
      };
      opened.onclose = () => {
        if (socket === opened) retry();
      };
    } catch {
      if (current === attempt) retry();
    }
  }

  const reconnect = () => {
    failures = 0;
    void connect();
  };
  const onVisible = () => {
    if (document.hidden) return;
    // Phones cut sockets of background apps without closing them, so ask first.
    if (socket?.readyState === WebSocket.OPEN) ping();
    else reconnect();
  };
  const onOffline = () => {
    disconnect();
    setStatus("offline");
  };

  // A request that gets through shows that the server is back, so do not wait
  // for the next attempt. "connecting" keeps the requests after it from trying too.
  const onAnswer = (event: { type: string; action?: { type: string; manual?: boolean } }) => {
    if (event.type !== "updated" || event.action?.type !== "success" || event.action.manual) return;
    if (useConnection.getState().status !== "offline") return;
    setStatus("connecting");
    void connect();
  };
  const unsubscribe = [
    queryClient.getQueryCache().subscribe(onAnswer),
    queryClient.getMutationCache().subscribe(onAnswer),
  ];

  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", reconnect);
  window.addEventListener("offline", onOffline);
  setStatus("connecting");
  void connect();

  return () => {
    for (const stop of unsubscribe) stop();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", reconnect);
    window.removeEventListener("offline", onOffline);
    disconnect();
  };
}

/** Keeps the cache in step with other devices while `enabled`. */
export function useRealtime(enabled: boolean) {
  useEffect(() => (enabled ? startRealtime() : undefined), [enabled]);
}
