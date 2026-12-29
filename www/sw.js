const VER = 'noor-v10.10.3-101003-r5';
const AUDIO_CACHE = 'noor-audio-v1';
const STATIC_CACHE = VER + '-static';

const SHELL = [
  './',
  './index.html',
  './noor-ui_2.js',
  './qibla-pro_2.js',
  './radios_2.js',
  './sira-ibn-hisham_2.js',
  './version_3.json'
];

const API_HOSTS = [
  'api.alquran.cloud',
  'everyayah.com',
  'mp3quran.net',
  'server8.mp3quran.net',
  'server11.mp3quran.net',
  'server12.mp3quran.net'
];

function isAudioRequest(req) {
  const url = new URL(req.url);
  return req.destination === 'audio' || /\.(mp3|ogg|m4a|aac)(\?.*)?$/i.test(url.pathname);
}

function isApiHost(url) {
  return API_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.map((key) => {
        if (key === VER || key === STATIC_CACHE || key === AUDIO_CACHE) return Promise.resolve();
        if (key.startsWith('noor-v')) {
          return (async () => {
            try {
              const oldCache = await caches.open(key);
              const audioStore = await caches.open(AUDIO_CACHE);
              const requests = await oldCache.keys();
              for (const r of requests) {
                if (isAudioRequest(r)) {
                  const res = await oldCache.match(r);
                  if (res) await audioStore.put(r, res);
                }
              }
            } catch (_) {}
            return caches.delete(key);
          })();
        }
        return caches.delete(key);
      })
    );
    await self.clients.claim();
  })());
});

async function handleRangeAudio(request) {
  const cache = await caches.open(AUDIO_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });

  if (cached && request.headers.has('range')) {
    const buf = await cached.arrayBuffer();
    const total = buf.byteLength;
    const match = /bytes=(\d+)-(\d*)/.exec(request.headers.get('range') || '');
    const start = match ? parseInt(match[1], 10) : 0;
    const end = match && match[2] ? Math.min(parseInt(match[2], 10), total - 1) : total - 1;
    const slice = buf.slice(start, end + 1);
    return new Response(slice, {
      status: 206,
      statusText: 'Partial Content',
      headers: {
        'Content-Type': cached.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Content-Length': String(slice.byteLength),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  try {
    const netRes = await fetch(request);
    if (netRes && netRes.status === 200) {
      cache.put(request, netRes.clone()).catch(() => {});
    }
    return netRes;
  } catch (err) {
    if (cached) return cached;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  if (isAudioRequest(req)) {
    event.respondWith(handleRangeAudio(req));
    return;
  }

  if (isApiHost(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE);
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (err) {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        throw err;
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(STATIC_CACHE);
    const cached = await cache.match(req);
    if (cached) return cached;

    try {
      const netRes = await fetch(req);
      if (netRes && netRes.ok && url.origin === self.location.origin) {
        cache.put(req, netRes.clone()).catch(() => {});
      }
      return netRes;
    } catch (err) {
      if (req.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
