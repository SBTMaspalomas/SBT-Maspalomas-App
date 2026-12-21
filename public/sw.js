// Service worker de SBT Maspalomas: SOLO notificaciones push (no guarda nada en
// caché ni intercepta peticiones, así que no puede servir versiones antiguas de
// la app). Lo registra src/lib/push.ts al activar los avisos en el móvil.
//
// Mensaje esperado (lo envía la Edge Function push-notifications):
// { title, body, url, tag, icon? }

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "SBT Maspalomas";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: data.icon || "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
    }),
  );
});

// Al tocar la notificación: abrir la app (o enfocarla si ya está abierta).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
