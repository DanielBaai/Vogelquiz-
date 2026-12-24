const CACHE_NAAM = 'vogelquiz-v1';

const BASIS_BESTANDEN = [
  './',
  'index.html',
  'quiz.html',
  'oefen.html',
  'statistieken.html',
  'vogels.js',
  'voortgang.js',
  'manifest.json',
  'afbeeldingen/Vink.jpg',
  'afbeeldingen/Goed.jpeg',
  'afbeeldingen/Fout1.png'
];

// Installeren: basisbestanden opslaan in de cache
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAAM).then(cache => cache.addAll(BASIS_BESTANDEN))
  );
  self.skipWaiting();
});

// Activeren: oude caches opruimen als je ooit het versienummer ophoogt (v2, v3, ...)
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(namen =>
      Promise.all(namen.filter(naam => naam !== CACHE_NAAM).map(naam => caches.delete(naam)))
    )
  );
  self.clients.claim();
});

// Ophalen: eerst uit cache, anders van internet (en direct cachen voor de volgende keer!)
self.addEventListener('fetch', event => {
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