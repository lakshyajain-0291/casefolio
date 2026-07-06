// Kill switch. Earlier versions of the site installed a service worker at this
// URL. Browsers that still have it fetch this file when they check for updates;
// it clears the caches it made and unregisters itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.registration.unregister()),
  );
});
