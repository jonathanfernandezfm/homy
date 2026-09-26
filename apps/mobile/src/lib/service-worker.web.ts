/**
 * Registers `public/sw.js`, the worker that makes the web build an installable
 * home-screen app: a fast launch from cached, content-hashed files, and — once
 * Web Push lands — the thing a notification is delivered to.
 *
 * The web half of `service-worker.ts`; same exports, same shapes.
 *
 * Production builds only. `__DEV__` is true under `expo start --web`, whose
 * bundle is *not* content-hashed and changes on every save; a worker caching it
 * would be serving a stale app from the second reload on, which is the kind of
 * bug that costs an afternoon before anybody thinks to look at DevTools'
 * Application tab. `expo export` builds with `__DEV__` false, which is what the
 * image ships (`Dockerfile.web`).
 *
 * It never throws. A browser that has no workers (an old one, a private window
 * in some, a page not served over HTTPS) simply runs the app as an ordinary web
 * page, and a failed registration is logged rather than surfaced — nothing on
 * screen depends on it.
 */

const SCRIPT_URL = '/sw.js';

/**
 * The one registration, shared: `registerServiceWorker` starts it and
 * `serviceWorkerRegistration` waits on it, whichever is called first.
 */
let pending: Promise<ServiceWorkerRegistration | null> | null = null;

function isSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
}

async function register(): Promise<ServiceWorkerRegistration | null> {
  if (__DEV__ || !isSupported()) return null;
  try {
    // `scope: '/'` spelled out, though it is already the default for a
    // script served from the root: the worker has to see every navigation.
    await navigator.serviceWorker.register(SCRIPT_URL, { scope: '/' });
    // `ready` rather than the registration `register` resolved with: that one
    // may still be installing, and a push subscription needs an *active*
    // worker. `ready` only resolves once there is one.
    return await navigator.serviceWorker.ready;
  } catch (error) {
    console.warn('[service-worker] registration failed', error);
    return null;
  }
}

/**
 * Registers the worker, once per page load. Fire and forget — the root layout
 * calls it from an effect and has nothing to wait for.
 */
export function registerServiceWorker(): void {
  void serviceWorkerRegistration();
}

/**
 * The active registration, registering first if nobody has yet — or `null`
 * when there will never be one (development, or a browser without workers).
 * This is what Web Push subscribes through (`registration.pushManager`).
 */
export function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  pending ??= register();
  return pending;
}
