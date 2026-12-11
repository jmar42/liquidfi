/* Liquidfi service worker: ONLY shows alerts. It has no fetch handler, so it never caches or changes what the app loads. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
/* v2.48q: room for an order's fill list (one line per fill; expand the alert to read them) */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  const title = String(d.t || 'Liquidfi').slice(0, 80), body = String(d.b || 'A stop order changed. Open Liquidfi to see it.').slice(0, 600), tag = String(d.tag || 'liquidfi');
  const o = { body, tag, renotify: !d.q, silent: !!d.q, icon: 'icon-192.png', badge: 'badge-96.png' };   /* v2.48t: q = an update of an alert already shown (more fills of the same group): replace it quietly */
  if (tag.startsWith('px-')) o.actions = [{ action: 'pxoff', title: 'Turn off price alerts' }];   /* v2.48a: price alerts can be turned off right from the alert */
  /* v2.50z: also tell an open Liquidfi page, so it refreshes balances and Recent right away */
  const tell = self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => L.forEach((c) => { try { c.postMessage({ liquidfiPush: tag }); } catch (x) {} })).catch(() => {});
  e.waitUntil(Promise.all([self.registration.showNotification(title, o), tell]));
});
/* tapping an alert opens what it's about. v2.48o (Jeff: "it just went to the app home when I clicked on it"): Android can reload a
   background tab when it comes to the front, and a message sent to it was lost. Now the tag is also left in a small note ("lf-note"
   cache, one entry, no wallet data) that the app reads when it opens, unlocks or comes back to the front, then deletes. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const tag = e.action === 'pxoff' ? 'pxoff' : String(e.notification.tag || ''), scope = self.registration.scope;
  const note = tag ? caches.open('lf-note').then((c) => c.put('/__note', new Response(JSON.stringify({ tag, t: Date.now() })))).catch(() => {}) : Promise.resolve();
  e.waitUntil(note.then(() => self.clients.matchAll({ type: 'window', includeUncontrolled: true })).then((L) => {
    L = L.filter((c) => c.url.startsWith(scope) && 'focus' in c);
    const c = L.find((x) => x.visibilityState === 'visible') || L.find((x) => x.focused) || L[0];
    if (c) { try { c.postMessage({ liquidfiGo: tag }); } catch (x) {} return c.focus(); }
    return self.clients.openWindow(scope + (tag ? '#n=' + encodeURIComponent(tag) : ''));
  }));
});
