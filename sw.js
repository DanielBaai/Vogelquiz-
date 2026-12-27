const CACHE_NAAM = 'vogelquiz-v18';

const BASIS_BESTANDEN = [
  './',
  'index.html',
  'quiz.html',
  'oefen.html',
  'statistieken.html',
  'ranglijst.html',
  'ranglijst.js',
  'vogels.js',
  'voortgang.js',
  'manifest.json',
  'afbeeldingen/Roerdomp.jpg',
  'afbeeldingen/oeverpieper.jpg',
  'afbeeldingen/Goed.jpg',
  'afbeeldingen/Fout.jpg'
];

// Installeren: basisbestanden vers ophalen (omzeilt oude HTTP-cache)
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAAM).then(cache =>
      Promise.all(
        BASIS_BESTANDEN.map(url =>
          cache.add(new Request(url, { cache: 'reload' })).catch(err => {
            console.warn('Kon niet cachen:', url, err);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

// Activeren: oude caches opruimen
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(namen =>
      Promise.all(namen.filter(naam => naam !== CACHE_NAAM).map(naam => caches.delete(naam)))
    )
  );
  self.clients.claim();
});

// Ophalen: network-first voor HTML/JS/CSS, cache-first voor foto's & audio
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.url.includes('supabase.co')) {
    return;
  }

  const url = new URL(event.request.url);
  const isCode =
    event.request.mode === 'navigate' ||
    /\.(html|js|css)$/i.test(url.pathname) ||
    url.pathname.endsWith('/');

  if (isCode) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then(response => {
          if (response && response.status === 200) {
            const kopie = response.clone();
            caches.open(CACHE_NAAM).then(cache => cache.put(event.request, kopie));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        if (response && response.status === 200) {
          const kopie = response.clone();
          caches.open(CACHE_NAAM).then(cache => cache.put(event.request, kopie));
        }
        return response;
      });
    })
  );
});