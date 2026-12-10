/* Offline support. build.py fills in the version and the file list. */
var VERSION = "cards-d8135b7ab3";
var FILES = ["./", "./app.js", "./cards.js", "./icons/apple-touch-icon.png", "./icons/favicon-32.png", "./icons/icon-192.png", "./icons/icon-512.png", "./images/fig1.png", "./images/fig2.png", "./images/fig3.png", "./images/fig4.png", "./images/fig5.png", "./images/fig6.png", "./images/figC1.png", "./images/figD1.png", "./images/figD2.png", "./images/figD3.png", "./images/figD4.png", "./images/figD5.png", "./images/table1.png", "./images/table2.png", "./images/table3.png", "./images/table4.png", "./images/table5.png", "./images/table6.png", "./images/tableC1.png", "./images/tableC2.png", "./images/tableD1.png", "./images/tableD10.png", "./images/tableD11.png", "./images/tableD12.png", "./images/tableD13.png", "./images/tableD14.png", "./images/tableD2.png", "./images/tableD3.png", "./images/tableD4.png", "./images/tableD5.png", "./images/tableD6.png", "./images/tableD7.png", "./images/tableD8.png", "./images/tableD9.png", "./index.html", "./manifest.webmanifest", "./style.css"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Network first, so edits show up at once; the saved copy is used when offline. */
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(function (res) {
    if (res.ok && new URL(e.request.url).origin === location.origin) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (hit) { return hit || caches.match("./index.html"); });
  }));
});
