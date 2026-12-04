// MotherCAD approvals: shows a notification when a station asks a supervisor, and opens the request on tap.
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { title: "MotherCAD", body: event.data ? event.data.text() : "" }; }
  event.waitUntil(self.registration.showNotification(d.title || "MotherCAD approval", {
    body: d.body || "A station asks for your approval.",
    icon: "/icon.png", badge: "/icon.png", tag: d.tag || "approval", renotify: true,
    data: { url: d.url || "/approve" },
  }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/approve", self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if (c.url.includes("/approve") && "focus" in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
