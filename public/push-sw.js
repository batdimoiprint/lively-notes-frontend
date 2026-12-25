// Push notifications. The production service worker imports this file and adds
// offline support. In development it is registered on its own.

self.addEventListener("push", (event) => {
  let data = { title: "Lively Notes", body: "You have a notification!" };

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: "/android-chrome-192x192.png",
    badge: "/favicon-32x32.png",
    tag: data.tag || "lively-notes",
    renotify: true,
    data: {
      url: data.url || "/",
    },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url || "/";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      const [open] = windows;
      if (!open) return self.clients.openWindow(url);
      // The app changes its own view, so an unsaved draft survives.
      open.postMessage({ type: "open", url });
      return open.focus();
    })
  );
});
