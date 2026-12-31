// Groovebox offline: app shell (CACHE) and bundled sample banks (BANK_CACHE) are cached separately
// so app version bumps never re-download the ~20 MB banks/ library.
const CACHE = 'gb-v254.5';
const BANK_CACHE = 'gb-banks-v1';
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "gb-wasm.js",
  "gb-bank.js",
  "gb-dsp-core.js",
  "gb-sampling.js",
  "gb-gen-perf.js",
  "gb-breaks-ui.js",
  "gb-dsp-worker.js",
  "manifest.webmanifest",
  "icon-192.png",
  "icon-512.png"
];
const BANK_FILES = [
  "banks/audio/field-01-dharamshala-rain.mp4",
  "banks/audio/field-02-wind-and-cars.mp4",
  "banks/audio/field-03-river-high-flow.mp4",
  "banks/audio/field-04-woods-wind-birds.mp4",
  "banks/audio/field-05-market-alley.mp4",
  "banks/audio/field-06-market-uganda.mp4",
  "banks/audio/field-07-freight-train.mp4",
  "banks/audio/field-08-church-bells.mp4",
  "banks/audio/field-09-night-waves.mp4",
  "banks/audio/field-10-rain-thunder-cars.mp4",
  "banks/audio/field-11-thunderstorm.mp4",
  "banks/audio/field-12-beach-waves.mp4",
  "banks/audio/field-13-borneo-rainforest.mp4",
  "banks/audio/field-14-forest-birds.mp4",
  "banks/audio/field-15-forest-road.mp4",
  "banks/audio/field-16-nile-night.mp4",
  "banks/audio/field-17-jungle-ocean.mp4",
  "banks/audio/machines-01-dialup.mp4",
  "banks/audio/machines-02-atm-printer.mp4",
  "banks/audio/machines-03-dot-matrix.mp4",
  "banks/audio/machines-04-inkjet.mp4",
  "banks/audio/machines-05-typewriter.mp4",
  "banks/audio/machines-06-tailor-shop.mp4",
  "banks/audio/machines-07-factory-rain.mp4",
  "banks/audio/machines-08-radio-sweep.mp4",
  "banks/audio/space-01-saturn-aurora.mp4",
  "banks/audio/space-02-jupiter-plasma.mp4",
  "banks/audio/space-03-neutron-stars.mp4",
  "banks/audio/space-04-golden-greetings.mp4",
  "banks/audio/space-05-moxie-mars.mp4",
  "banks/audio/space-06-apollo8-orbit.mp4",
  "banks/audio/space-07-mars-helicopter.mp4",
  "banks/audio/space-08-interplanetary.mp4",
  "banks/audio/space-09-mars-wind.mp4",
  "banks/audio/space-10-earth-chorus.mp4",
  "banks/audio/voices-01-bank-holiday.mp4",
  "banks/audio/voices-02-farewell.mp4",
  "banks/audio/voices-03-hamlet-cylinder.mp4",
  "banks/audio/voices-04-space-dinner.mp4",
  "banks/audio/voices-05-nixon-tape.mp4",
  "banks/audio/voices-06-gettysburg-reader.mp4",
  "banks/audio/voices-07-challenger.mp4",
  "banks/audio/voices-08-fear-itself.mp4",
  "banks/audio/voices-09-apollo-canary.mp4",
  "banks/breaks/breaks-01-170-roller.mp4",
  "banks/breaks/breaks-02-100-stomp.mp4",
  "banks/breaks/breaks-03-boom-bap-85.mp4",
  "banks/breaks/breaks-04-tech-shuffle.mp4",
  "banks/breaks/breaks-05-windy-city.mp4",
  "banks/breaks/breaks-06-lazy-90.mp4",
  "banks/breaks/breaks-07-stick-click.mp4",
  "banks/breaks/breaks-08-get-over-it.mp4",
  "banks/breaks/breaks-09-funky-105.mp4",
  "banks/breaks/breaks-10-stezzer-105.mp4",
  "banks/breaks/breaks-11-west-coast-90.mp4",
  "banks/breaks/breaks-12-broken-140.mp4",
  "banks/breaks/breaks-13-sharp-174.mp4",
  "banks/breaks/breaks-14-fog-bank-174.mp4",
  "banks/breaks/breaks-15-dark-trap-140.mp4",
  "banks/breaks/breaks-16-cult-140.mp4",
  "banks/breaks/breaks-17-club-130.mp4",
  "banks/breaks/breaks-18-errorcell-140.mp4"
];

self.addEventListener('install', e => {
  e.waitUntil(
    Promise.all([
      caches.open(CACHE).then(c => c.addAll(FILES)),
      caches.open(BANK_CACHE).then(c => Promise.allSettled(BANK_FILES.map(u => c.match(u).then(hit => hit || c.add(u).catch(() => {}))))),
    ]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== BANK_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if ((u.origin !== self.location.origin && !isFont) || e.request.destination === 'audio' || e.request.headers.has('range')) return;
  // the page itself: the newest from the network when online, the kept copy when not (so a new version shows on the first visit)
  if (e.request.mode === 'navigate') {
    const main = /\/$|index\.html$/.test(u.pathname);
    e.respondWith(
      fetch(e.request)
        .then(r => { if (r.ok && main) { const copy = r.clone(); caches.open(CACHE).then(c => c.put('index.html', copy)); } return r; })
        .catch(() => caches.open(CACHE).then(c => c.match(main ? 'index.html' : e.request)))
    );
    return;
  }
  // app shell CSS/JS (excluding gb-wasm.js): network-first so a fresh index.html never pairs with stale styles.css or gb-*.js
  if (u.origin === self.location.origin && /\/(?:styles\.css|gb-(?!wasm\.js$)[^/]+\.js)$/.test(u.pathname)) {
    e.respondWith(
      fetch(e.request)
        .then(r => { if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); } return r; })
        .catch(() => caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })))
    );
    return;
  }
  const cacheName = u.origin === self.location.origin && /\/banks\//.test(u.pathname) ? BANK_CACHE : CACHE;
  e.respondWith(caches.open(cacheName).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r && (r.ok || r.type === 'opaque') && isFont) { const copy = r.clone(); c.put(e.request, copy); }
    return r;
  }))));
});
