const CACHE_NAAM = 'vogelquiz-v12';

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

// Installeren: basisbestanden opslaan in de cache
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAAM).then(cache => cache.addAll(BASIS_BESTANDEN))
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

// Ophalen: eerst uit cache, anders van internet (maar sla Supabase & POST-verzoeken over!)
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.url.includes('supabase.co')) {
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