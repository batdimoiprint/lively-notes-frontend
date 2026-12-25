import api from "@/api/axiosInstance";

export type PushState = "unsupported" | "blocked" | "off" | "on";

function isSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function getPushState(): Promise<PushState> {
  if (!isSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const worker = await navigator.serviceWorker.getRegistration();
  return (await worker?.pushManager.getSubscription()) ? "on" : "off";
}

/**
 * Asks for permission and registers this device for reminders. Call it from a
 * tap or click: browsers ignore or penalise prompts that nobody asked for.
 * Throws with a message for the user when the device cannot be registered.
 */
export async function subscribeToPush(): Promise<void> {
  if (!isSupported()) throw new Error("This browser cannot show notifications.");
  if ((await Notification.requestPermission()) !== "granted") {
    throw new Error("Notifications are blocked for this site in the browser settings.");
  }

  const { data } = await api.get<{ publicKey?: string }>("/api/push/vapid-public-key");
  if (!data.publicKey) throw new Error("Notifications are not set up on this server.");

  const worker = await navigator.serviceWorker.ready;
  // A subscription made for another server key can never be used again.
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  const subscription = await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: data.publicKey,
  });

  try {
    await api.post("/api/push/subscribe", subscription.toJSON());
  } catch {
    // Without the server's copy no reminder can arrive, so do not look subscribed.
    await subscription.unsubscribe();
    throw new Error("The server did not save this device. Try again.");
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  const worker = await navigator.serviceWorker.getRegistration();
  const subscription = await worker?.pushManager.getSubscription();
  if (!subscription) return;
  await api.post("/api/push/unsubscribe", { endpoint: subscription.endpoint });
  await subscription.unsubscribe();
}

export async function sendTestNotification(): Promise<string> {
  const { data } = await api.post<{ message: string }>("/api/push/test");
  return data.message;
}
