// Leash service worker: shows the approval alerts our server pushes (see
// src/server/alerts/send.ts) and opens the dashboard's approvals when one is tapped.

self.addEventListener("push", (event) => {
  const alert = event.data
    ? event.data.json()
    : {
        title: "Leash",
        body: "Your agent asks for approval.",
        url: "/#approvals",
      };
  event.waitUntil(
    self.registration.showNotification(alert.title, {
      body: alert.body,
      // Same payment, same tag: a second alert for it replaces the first instead of stacking.
      tag: alert.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: alert.url },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data?.url || "/"));
});
