/**
 * The service worker, on a device: there is none.
 *
 * A native build has no service worker to register — its bundle ships inside
 * the app, and its notifications come through Expo. This file exists so that
 * `app/_layout.tsx` can call the same function on every platform, and so that
 * nothing web-only is ever reached for on a phone. Its mirror,
 * `service-worker.web.ts`, is the one that does the work; the two export the
 * same names and shapes, like `push.ts`/`push.web.ts`.
 */

/** Registers the web app's worker. Nothing to register here. */
export function registerServiceWorker(): void {
  // No worker on a device.
}

/** The active worker registration, which a device never has. */
export async function serviceWorkerRegistration(): Promise<ServiceWorkerRegistration | null> {
  return null;
}
