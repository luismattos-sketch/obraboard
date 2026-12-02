// Item 10.3: service worker só para os lembretes (sem cache offline).
self.addEventListener("push", (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch {
    d = {};
  }
  event.waitUntil(
    self.registration.showNotification(d.titulo || "Frentia", {
      body: d.texto || "",
      tag: d.tag,
      icon: "/apple-icon.png",
      badge: "/icon.png",
      data: { url: d.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((janelas) => {
      for (const j of janelas) {
        if (j.url === url && "focus" in j) return j.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
