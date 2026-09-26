// Homy's service worker — the web build only (`src/lib/service-worker.web.ts`
// registers it; native builds never load this file).
//
// Why it exists: an iPhone runs Homy as a home-screen web app, and a home-screen
// launch should draw the first screen from the phone rather than wait on a 9 MB
// bundle over whatever signal the kitchen has. A registered worker is also what
// makes the app installable in Chrome, and it is where Web Push arrives.
//
// Hand-written on purpose — no Workbox, no build step. `public/` is copied into
// the export verbatim, so what is in this file is exactly what ships, and it is
// short enough to be read in one sitting. Keep it that way: it runs in front of
// every request the app makes, and a bug here outlives the deploy that fixes it
// until the browser next checks for an update.
//
// What it does, and — as importantly — what it never does:
//
// - **Navigations** (the HTML documents): network first. A fresh document on
//   every launch, so a deploy is visible the moment it lands; the copy kept here
//   is only ever served when the network is gone. Never HTML from an old deploy
//   while the server is reachable.
// - **`/_expo/static/` and `/assets/`**: cache first. Every file under them
//   carries a hash of its own contents in its name (see `web-server/nginx.conf`),
//   so a cached copy can never be stale — only unused.
// - **Everything else on this origin** (the manifest, icons, this file): not
//   answered here at all, so the browser fetches it exactly as it would without
//   a worker, HTTP cache headers included.
// - **Anything cross-origin — the API, sign-in — and anything that is not a
//   GET**: never touched. Those responses belong to a person and a session;
//   caching one would show somebody yesterday's chores, or somebody else's.
//
// Served with `Cache-Control: no-cache` from its own location in `nginx.conf`,
// so a new version is picked up on the next launch rather than after a day.

// ------------------------------------------------------------------ caches
//
// Bump this only when the *shape* of what is cached changes (a new strategy, a
// different key). An ordinary deploy does not need it: hashed assets get new
// names on their own, and pages are network-first. Bumping it makes `activate`
// delete every cache a previous version left behind.
const CACHE_VERSION = 1;
const PAGES_CACHE = `homy-pages-v${CACHE_VERSION}`;
const ASSETS_CACHE = `homy-assets-v${CACHE_VERSION}`;
const CURRENT_CACHES = [PAGES_CACHE, ASSETS_CACHE];

// Caps, so years of deploys do not pile up on a phone. The asset cache holds
// one bundle, its fonts and images per deploy — a few dozen files — and old
// deploys' hashes are never asked for again. The pages cache gains an entry per
// distinct URL opened (every `/q/<token>` is its own), each a few kilobytes.
// Trimming is oldest-first by insertion order, which is the order `Cache.keys()`
// reports; a trimmed file that is still wanted is simply fetched again.
const MAX_ASSET_ENTRIES = 80;
const MAX_PAGE_ENTRIES = 30;

// The content-hashed prefixes, exactly as `nginx.conf` marks them `immutable`.
const IMMUTABLE_PREFIXES = ['/_expo/static/', '/assets/'];

// ------------------------------------------------------------------ routing

/**
 * Which strategy answers `request`: `'page'`, `'asset'`, or `null` for "let the
 * browser handle it". The whole of the worker's policy is in this function —
 * everything below only carries out what it decided.
 */
function strategyFor(request) {
  if (request.method !== 'GET') return null;

  const url = new URL(request.url);
  // The API lives on its own origin (`EXPO_PUBLIC_API_URL`), and so does every
  // font or script the app might one day pull from elsewhere. None of it is
  // ours to cache.
  if (url.origin !== self.location.origin) return null;

  if (request.mode === 'navigate') return 'page';

  // A `Range` request answers with a 206, which `Cache.put` refuses; media is
  // the only thing that asks for one, and it streams fine on its own.
  if (request.headers.has('range')) return null;

  if (IMMUTABLE_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return 'asset';

  return null;
}

/**
 * Only a plain, complete, same-origin `200` is worth keeping. That rules out
 * opaque and redirected responses (Safari refuses to serve a redirected response
 * to a navigation from a worker), partial content, and every error page.
 */
function isCacheable(response) {
  return response.status === 200 && response.type === 'basic' && !response.redirected;
}

async function trimCache(name, maxEntries) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  for (let i = 0; i < excess; i++) {
    await cache.delete(keys[i]);
  }
}

/**
 * Network first. The live document when there is one — and a copy of it kept
 * for the day there is not. Offline, the last copy of this very URL, then the
 * last copy of `/`: the export boots the same bundle from every document and
 * expo-router routes from the address bar, so the home document is a working
 * shell for any route whose own copy was never kept.
 */
async function networkFirstPage(event) {
  const { request } = event;
  try {
    const response = await fetch(request);
    if (isCacheable(response)) {
      const copy = response.clone();
      event.waitUntil(
        caches
          .open(PAGES_CACHE)
          .then((cache) => cache.put(request, copy))
          .then(() => trimCache(PAGES_CACHE, MAX_PAGE_ENTRIES)),
      );
    }
    return response;
  } catch (error) {
    const cache = await caches.open(PAGES_CACHE);
    // `ignoreSearch`: `/?from=shortcut` is the same document as `/`.
    const cached = (await cache.match(request, { ignoreSearch: true })) ?? (await cache.match('/'));
    if (cached) return cached;
    // Nothing kept: the browser's own offline page is more honest than any
    // placeholder this file could invent.
    throw error;
  }
}

/** Cache first, for files whose name already promises they never change. */
async function cacheFirstAsset(event) {
  const { request } = event;
  const cache = await caches.open(ASSETS_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isCacheable(response)) {
    const copy = response.clone();
    event.waitUntil(
      cache.put(request, copy).then(() => trimCache(ASSETS_CACHE, MAX_ASSET_ENTRIES)),
    );
  }
  return response;
}

// ------------------------------------------------------------------ lifecycle

// Installed, the worker keeps a copy of `/` so the very first offline launch has
// a shell to fall back to — the page that registered this worker was loaded
// before it existed, so nothing else has been cached yet. `reload` skips the
// HTTP cache: this must be what the server says now.
//
// Best effort, deliberately. A failed install discards the worker entirely, and
// "no offline fallback yet" is much better than "no worker" over one bad
// request; the next successful navigation fills the cache anyway.
//
// `skipWaiting` because there is nothing to protect by waiting: every strategy
// here is safe to swap under a running page, and an update should not have to
// wait until every tab of the app has been closed — on a phone, that is never.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PAGES_CACHE)
      .then((cache) => cache.add(new Request('/', { cache: 'reload' })))
      .catch(() => undefined),
  );
  self.skipWaiting();
});

// Every cache that is not one of this version's goes, then the worker takes
// over the pages already open rather than only the ones opened after it.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => !CURRENT_CACHES.includes(name)).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// ------------------------------------------------------------------ fetch

self.addEventListener('fetch', (event) => {
  const strategy = strategyFor(event.request);
  if (strategy === 'page') {
    event.respondWith(networkFirstPage(event));
  } else if (strategy === 'asset') {
    event.respondWith(cacheFirstAsset(event));
  }
  // Otherwise no `respondWith`: the browser fetches the request itself, exactly
  // as if this worker did not exist.
});

// ------------------------------------------------------------------ push
//
// Web Push arrives here: the API sends `{ title, body, data }` as JSON
// (`apps/api/src/notifications/infra/web-push-sender.ts`), the same words and
// the same `data` bag it gives Expo for a phone.
//
// A notification is shown for **every** push, whatever arrived. The
// subscription promised `userVisibleOnly: true`; a push that shows nothing
// breaks that promise, and Safari answers by revoking the subscription after a
// few of them. So a payload that cannot be read still becomes a plain "Homy".
//
// No `tag`: two nudges about two chores are two notifications, not one that
// replaces the other. No `badge` either — that wants a monochrome silhouette,
// and the app has no such icon; Android draws a generic one instead.
//
// There is deliberately no `pushsubscriptionchange` handler. Re-subscribing
// from here would mean calling the API from the worker, which knows neither the
// API's address (it is baked into the bundle, not this file) nor holds the
// session; the app re-registers its current subscription on every launch
// instead (`src/lib/push.web.ts`, `obtainPushAddress`).

const FALLBACK_TITLE = 'Homy';
const NOTIFICATION_ICON = '/icon-192.png';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** `[title, options]` for `showNotification`, from whatever the push carried. */
function notificationFrom(pushData) {
  let payload = null;
  try {
    payload = pushData ? pushData.json() : null;
  } catch {
    payload = null;
  }
  if (!isPlainObject(payload)) payload = {};

  const title =
    typeof payload.title === 'string' && payload.title.length > 0 ? payload.title : FALLBACK_TITLE;
  const options = { icon: NOTIFICATION_ICON };
  if (typeof payload.body === 'string') options.body = payload.body;
  // Only the `data` bag rides along to the tap — it is all the app reads.
  if (isPlainObject(payload.data)) options.data = payload.data;
  return [title, options];
}

self.addEventListener('push', (event) => {
  const [title, options] = notificationFrom(event.data);
  event.waitUntil(self.registration.showNotification(title, options));
});

// ------------------------------------------------------------------ notificationclick
//
// A tap lands here. The worker does not decide where it goes: it hands the
// notification's `data` to the app, which routes it through the same untrusted
// payload → route mapping as the phone build
// (`src/features/notifications/notification-route.ts`).
//
// - A window of the app is already open: focus it and post the data
//   (`homy:notification-tap`), which `subscribeToNotificationTaps` hears.
// - None is: open `/?notification=<json>`, which `consumeInitialNotification`
//   reads once and strips from the address bar.

const TAP_MESSAGE = 'homy:notification-tap';

async function openApp(data) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const open = windows.find((client) => {
    try {
      return new URL(client.url).origin === self.location.origin;
    } catch {
      return false;
    }
  });

  if (open) {
    open.postMessage({ type: TAP_MESSAGE, data });
    // A browser may refuse the focus (it decides what counts as a user
    // gesture); the message has been delivered either way.
    await open.focus().catch(() => undefined);
    return;
  }

  const url = data === null ? '/' : `/?notification=${encodeURIComponent(JSON.stringify(data))}`;
  await self.clients.openWindow(url);
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = isPlainObject(event.notification.data) ? event.notification.data : null;
  event.waitUntil(openApp(data));
});
