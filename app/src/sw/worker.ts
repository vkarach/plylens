import { cacheName, RUNTIME_CACHE, routeFor } from './strategy';

declare const self: ServiceWorkerGlobalScope;
declare const __PRECACHE__: string[];
declare const __VERSION__: string;

const CURRENT = cacheName(__VERSION__);
const scoped = (path: string) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CURRENT).then((cache) => cache.addAll(__PRECACHE__.map(scoped))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) => Promise.all(names.filter((name) => name.startsWith('plylens-v-') && name !== CURRENT).map((name) => caches.delete(name)))),
  );
});

async function shell(request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch {
    const cached = await caches.match(scoped('index.html'));
    if (cached) return cached;
    throw new TypeError('Offline and nothing cached');
  }
}

async function runtime(request: Request): Promise<Response> {
  const cache = await caches.open(RUNTIME_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const route = routeFor(event.request, self.location.origin);
  if (route === 'network') return;
  if (route === 'shell') event.respondWith(shell(event.request));
  else if (route === 'runtime') event.respondWith(runtime(event.request));
  else event.respondWith(caches.match(event.request).then((hit) => hit ?? fetch(event.request)));
});
