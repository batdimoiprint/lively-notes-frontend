import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { create } from "zustand";

/** True once a newer version is installed. It shows after the next reload. */
export const useUpdateReady = create(() => false as boolean);

interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

/** Shows the browser's install dialog. Null when installed or not offered. */
export const useInstall = create<{ install: (() => void) | null }>(() => ({ install: null }));

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  useInstall.setState({ install: () => void (event as InstallEvent).prompt() });
});
window.addEventListener("appinstalled", () => useInstall.setState({ install: null }));

/** Opens the view a tapped notification points to, without reloading the app. */
export function useNotificationLinks() {
  const navigate = useNavigate();
  useEffect(() => {
    const open = ({ data }: MessageEvent) => {
      if (data?.type === "open") navigate(data.url);
    };
    navigator.serviceWorker?.addEventListener("message", open);
    return () => navigator.serviceWorker?.removeEventListener("message", open);
  }, [navigate]);
}

export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  // The first install also takes control of the page, but it is not an update.
  let isUpdate = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (isUpdate) useUpdateReady.setState(true, true);
    isUpdate = true;
  });

  try {
    // Offline support needs built files. In development only the push handlers run.
    const worker = await navigator.serviceWorker.register(
      import.meta.env.PROD ? "/sw.js" : "/push-sw.js"
    );
    // An installed app can stay open for days, so look for updates on each return.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void worker.update().catch(() => undefined);
    });
  } catch (error) {
    console.error("Service worker registration failed:", error);
  }
}
