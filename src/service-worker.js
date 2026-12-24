// The build fills in the version and the list of files.
const CACHE = 'platepeek-__VERSION__';
const FILES = ['__FILES__'];

// Stores the whole app, so it opens without internet.
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

// Removes the files of older versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Scans and searches always go to the server and are never stored here.
  if (
    event.request.method !== 'GET' ||
    url.origin !== location.origin ||
    url.pathname.startsWith('/api/')
  )
    return;
  // Every page of the app is the same file, and the app decides what to show.
  const wanted = event.request.mode === 'navigate' ? '/' : event.request;
  // The stored files are the same for everyone, so a "Vary" header must not hide them.
  event.respondWith(
    caches.match(wanted, { ignoreVary: true }).then((saved) => saved ?? fetch(event.request)),
  );
});
