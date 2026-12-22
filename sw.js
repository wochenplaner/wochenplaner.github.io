// Nur für Benachrichtigungen. Speichert bewusst keine Plandaten auf dem Gerät.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* leere Nachricht */ }
  e.waitUntil(self.registration.showNotification(d.title || "Dein Plan wurde geändert", {
    body: d.body || "", tag: d.tag, icon: "icons/icon-192.png",
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) =>
    w.length ? w[0].focus() : self.clients.openWindow("./")));
});
