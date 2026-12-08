// Minimal Service Worker for PWA installability
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Pass through all requests to network (Supabase API stays live)
  event.respondWith(fetch(event.request));
});
