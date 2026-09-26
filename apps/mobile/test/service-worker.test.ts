import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createContext, runInContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * `public/sw.js` runs in front of every request the web app makes, and it is a
 * plain script copied into the export verbatim — no bundler, no types. So it is
 * run here the way a browser runs it: evaluated in a scope of its own, with a
 * `self`, a `caches` and a `fetch` it believes are real, and then handed
 * events.
 *
 * The property that matters most is the one that is easiest to break without
 * noticing: it must never answer a request to the API. A worker that caches an
 * authenticated response would show somebody yesterday's chores offline — or,
 * on a shared device, somebody else's.
 */

const APP_ORIGIN = 'https://app.example.org';
const API_ORIGIN = 'https://api.example.org';
const SOURCE = readFileSync(join(__dirname, '..', 'public', 'sw.js'), 'utf8');

type FakeResponse = { status: number; type: string; redirected: boolean; body: string };

function response(body: string, overrides: Partial<FakeResponse> = {}) {
  const res = { status: 200, type: 'basic', redirected: false, body, ...overrides };
  return { ...res, clone: () => res };
}

/** Enough of the Cache API for the worker: keyed by URL, insertion-ordered. */
class FakeCache {
  readonly entries = new Map<string, unknown>();

  private key(request: string | { url: string }, ignoreSearch = false): string {
    const url = new URL(typeof request === 'string' ? request : request.url, APP_ORIGIN);
    if (ignoreSearch) url.search = '';
    return url.href;
  }

  async match(request: string | { url: string }, options?: { ignoreSearch?: boolean }) {
    return this.entries.get(this.key(request, options?.ignoreSearch));
  }

  async put(request: string | { url: string }, value: unknown) {
    this.entries.set(this.key(request), value);
  }

  async add(request: { url: string }) {
    this.entries.set(this.key(request), response('<html>/</html>'));
  }

  async keys() {
    return [...this.entries.keys()].map((url) => ({ url }));
  }

  async delete(request: { url: string }) {
    return this.entries.delete(this.key(request));
  }
}

function fakeCaches() {
  const stores = new Map<string, FakeCache>();
  return {
    stores,
    async open(name: string) {
      let cache = stores.get(name);
      if (!cache) {
        cache = new FakeCache();
        stores.set(name, cache);
      }
      return cache;
    },
    async keys() {
      return [...stores.keys()];
    },
    async delete(name: string) {
      return stores.delete(name);
    },
  };
}

type Listener = (event: unknown) => void;

/** Evaluates `sw.js` in a fresh scope and returns the handles to drive it. */
function loadWorker() {
  const listeners = new Map<string, Listener>();
  const caches = fakeCaches();
  const fetch = vi.fn<(request: unknown) => Promise<unknown>>();
  const self = {
    location: new URL(`${APP_ORIGIN}/sw.js`),
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: vi.fn(),
    registration: {
      showNotification: vi.fn(
        async (_title: string, _options?: Record<string, unknown>) => undefined,
      ),
    },
    clients: {
      claim: vi.fn(async () => undefined),
      matchAll: vi.fn(async (_options?: unknown): Promise<unknown[]> => []),
      openWindow: vi.fn(async (_url: string) => null),
    },
  };
  class Request {
    readonly url: string;
    constructor(url: string) {
      this.url = new URL(url, APP_ORIGIN).href;
    }
  }
  runInContext(SOURCE, createContext({ self, caches, fetch, Request, URL, Promise, console }));
  return { listeners, caches, fetch, self };
}

function request(
  url: string,
  init: { method?: string; mode?: string; headers?: HeadersInit } = {},
) {
  return {
    url,
    method: init.method ?? 'GET',
    mode: init.mode ?? 'cors',
    headers: new Headers(init.headers),
  };
}

/** Dispatches a `fetch` event and returns what the worker answered with, if anything. */
function dispatchFetch(worker: ReturnType<typeof loadWorker>, req: ReturnType<typeof request>) {
  const pending: Promise<unknown>[] = [];
  let answer: Promise<unknown> | undefined;
  const event = {
    request: req,
    respondWith: vi.fn((value: Promise<unknown>) => {
      answer = value;
    }),
    waitUntil: (promise: Promise<unknown>) => pending.push(promise),
  };
  worker.listeners.get('fetch')?.(event);
  return {
    event,
    answered: event.respondWith.mock.calls.length > 0,
    async settle() {
      const value = await answer;
      await Promise.all(pending);
      return value;
    },
  };
}

describe('the service worker (public/sw.js)', () => {
  let worker: ReturnType<typeof loadWorker>;

  beforeEach(() => {
    worker = loadWorker();
  });

  describe('what it leaves alone', () => {
    it('never answers a request to the API, not even a GET', () => {
      const result = dispatchFetch(worker, request(`${API_ORIGIN}/trpc/household.get`));
      expect(result.answered).toBe(false);
    });

    it('never answers a cross-origin request that looks like a hashed asset', () => {
      const result = dispatchFetch(worker, request(`${API_ORIGIN}/_expo/static/js/web/x.js`));
      expect(result.answered).toBe(false);
    });

    it('never answers anything that is not a GET', () => {
      for (const method of ['POST', 'PUT', 'DELETE', 'HEAD']) {
        const result = dispatchFetch(worker, request(`${APP_ORIGIN}/assets/a.png`, { method }));
        expect(result.answered).toBe(false);
      }
    });

    it('leaves unhashed files to the browser and their own cache headers', () => {
      for (const path of ['/manifest.webmanifest', '/icon-192.png', '/sw.js']) {
        expect(dispatchFetch(worker, request(`${APP_ORIGIN}${path}`)).answered).toBe(false);
      }
    });

    it('leaves range requests alone, which the Cache API cannot store', () => {
      const req = request(`${APP_ORIGIN}/assets/clip.mp4`, { headers: { range: 'bytes=0-' } });
      expect(dispatchFetch(worker, req).answered).toBe(false);
    });
  });

  describe('navigations', () => {
    it('go to the network first, and keep a copy of what came back', async () => {
      worker.fetch.mockResolvedValue(response('<html>fresh</html>'));
      const result = dispatchFetch(worker, request(`${APP_ORIGIN}/stats`, { mode: 'navigate' }));

      expect(result.answered).toBe(true);
      expect(await result.settle()).toMatchObject({ body: '<html>fresh</html>' });
      const pages = worker.caches.stores.get('homy-pages-v1');
      expect(await pages?.match(`${APP_ORIGIN}/stats`)).toMatchObject({
        body: '<html>fresh</html>',
      });
    });

    it('never keep an error page or a redirect', async () => {
      worker.fetch.mockResolvedValueOnce(response('gone', { status: 404 }));
      await dispatchFetch(worker, request(`${APP_ORIGIN}/nope`, { mode: 'navigate' })).settle();
      worker.fetch.mockResolvedValueOnce(response('moved', { redirected: true }));
      await dispatchFetch(worker, request(`${APP_ORIGIN}/moved`, { mode: 'navigate' })).settle();

      expect(worker.caches.stores.get('homy-pages-v1')?.entries.size ?? 0).toBe(0);
    });

    it('fall back to the kept copy of the same URL when offline', async () => {
      worker.fetch.mockResolvedValueOnce(response('<html>stats</html>'));
      await dispatchFetch(worker, request(`${APP_ORIGIN}/stats`, { mode: 'navigate' })).settle();

      worker.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      const offline = dispatchFetch(worker, request(`${APP_ORIGIN}/stats`, { mode: 'navigate' }));
      expect(await offline.settle()).toMatchObject({ body: '<html>stats</html>' });
    });

    it('fall back to the home document for a route never kept', async () => {
      worker.fetch.mockResolvedValueOnce(response('<html>home</html>'));
      await dispatchFetch(worker, request(`${APP_ORIGIN}/`, { mode: 'navigate' })).settle();

      worker.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      const offline = dispatchFetch(worker, request(`${APP_ORIGIN}/q/abc`, { mode: 'navigate' }));
      expect(await offline.settle()).toMatchObject({ body: '<html>home</html>' });
    });

    it('fail as the network did when nothing was ever kept', async () => {
      worker.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
      const offline = dispatchFetch(worker, request(`${APP_ORIGIN}/q/abc`, { mode: 'navigate' }));
      await expect(offline.settle()).rejects.toThrow('Failed to fetch');
    });
  });

  describe('hashed assets', () => {
    const bundle = `${APP_ORIGIN}/_expo/static/js/web/entry-abc123.js`;

    it('come from the cache once fetched, without asking the network again', async () => {
      worker.fetch.mockResolvedValue(response('bundle'));
      await dispatchFetch(worker, request(bundle)).settle();
      const second = await dispatchFetch(worker, request(bundle)).settle();

      expect(second).toMatchObject({ body: 'bundle' });
      expect(worker.fetch).toHaveBeenCalledTimes(1);
    });

    it('are not kept when the server did not actually have them', async () => {
      worker.fetch.mockResolvedValue(response('missing', { status: 404 }));
      await dispatchFetch(worker, request(`${APP_ORIGIN}/assets/gone.png`)).settle();
      expect(worker.caches.stores.get('homy-assets-v1')?.entries.size ?? 0).toBe(0);
    });

    it('are trimmed oldest-first, so deploys do not pile up on a phone', async () => {
      worker.fetch.mockImplementation(async () => response('file'));
      for (let i = 0; i < 85; i++) {
        await dispatchFetch(worker, request(`${APP_ORIGIN}/assets/file-${i}.png`)).settle();
      }
      const assets = worker.caches.stores.get('homy-assets-v1');
      expect(assets?.entries.size).toBe(80);
      expect(await assets?.match(`${APP_ORIGIN}/assets/file-0.png`)).toBeUndefined();
      expect(await assets?.match(`${APP_ORIGIN}/assets/file-84.png`)).toBeDefined();
    });
  });

  describe('lifecycle', () => {
    it('keeps a copy of the home document on install, and takes over at once', async () => {
      let installing: Promise<unknown> | undefined;
      worker.listeners.get('install')?.({ waitUntil: (p: Promise<unknown>) => (installing = p) });
      await installing;

      expect(worker.self.skipWaiting).toHaveBeenCalled();
      expect(await worker.caches.stores.get('homy-pages-v1')?.match('/')).toBeDefined();
    });

    it('deletes every cache but its own on activate, then claims the open pages', async () => {
      await worker.caches.open('homy-assets-v0');
      await worker.caches.open('something-else');
      await worker.caches.open('homy-assets-v1');

      let activating: Promise<unknown> | undefined;
      worker.listeners.get('activate')?.({ waitUntil: (p: Promise<unknown>) => (activating = p) });
      await activating;

      expect(await worker.caches.keys()).toEqual(['homy-assets-v1']);
      expect(worker.self.clients.claim).toHaveBeenCalled();
    });
  });
});

/**
 * Web Push, from the worker's side: what a push shows, and where a tap goes.
 * Routing itself is the app's job (`notification-route.ts`), so what matters
 * here is that the payload's `data` reaches the app intact, one way or the
 * other.
 */
describe('push notifications in the service worker', () => {
  let worker: ReturnType<typeof loadWorker>;

  beforeEach(() => {
    worker = loadWorker();
  });

  /** Dispatches a `push` event carrying `data` (as `PushMessageData`) and waits on it. */
  async function dispatchPush(data: { json: () => unknown } | null) {
    let shown: Promise<unknown> | undefined;
    worker.listeners.get('push')?.({ data, waitUntil: (p: Promise<unknown>) => (shown = p) });
    await shown;
    return worker.self.registration.showNotification.mock.calls;
  }

  const json = (value: unknown) => ({ json: () => value });

  it('shows the title, body and data the API sent, with the app icon', async () => {
    const data = { kind: 'reminder', householdId: 'h1', choreId: 'c1' };
    const calls = await dispatchPush(json({ title: 'Dishes', body: 'Your turn', data }));

    expect(calls).toHaveLength(1);
    expect(calls[0]?.[0]).toBe('Dishes');
    expect(calls[0]?.[1]).toEqual({ icon: '/icon-192.png', body: 'Your turn', data });
    // No `tag`: two nudges must not collapse into one.
    expect(calls[0]?.[1]).not.toHaveProperty('tag');
  });

  it('always shows something, even for a payload it cannot read', async () => {
    // Safari revokes a subscription whose pushes show nothing.
    const unreadable = {
      json: () => {
        throw new SyntaxError('Unexpected token');
      },
    };
    for (const data of [null, unreadable, json('a string'), json([1, 2]), json({ title: '' })]) {
      worker.self.registration.showNotification.mockClear();
      const calls = await dispatchPush(data);
      expect(calls).toHaveLength(1);
      expect(calls[0]?.[0]).toBe('Homy');
      expect(calls[0]?.[1]).toEqual({ icon: '/icon-192.png' });
    }
  });

  it('keeps only a plain data bag, nothing else the payload carried', async () => {
    const calls = await dispatchPush(json({ title: 'Hi', data: ['not', 'a', 'bag'], extra: 1 }));
    expect(calls[0]?.[1]).toEqual({ icon: '/icon-192.png' });
  });

  /** Dispatches a `notificationclick` for a notification carrying `data`. */
  async function dispatchClick(data: unknown) {
    const notification = { data, close: vi.fn() };
    let handled: Promise<unknown> | undefined;
    worker.listeners.get('notificationclick')?.({
      notification,
      waitUntil: (p: Promise<unknown>) => (handled = p),
    });
    await handled;
    return notification;
  }

  function windowClient(url: string) {
    return { url, postMessage: vi.fn(), focus: vi.fn(async () => undefined) };
  }

  it('hands a tap to an open window of the app, and focuses it', async () => {
    const other = windowClient('https://elsewhere.example.org/');
    const app = windowClient(`${APP_ORIGIN}/stats`);
    worker.self.clients.matchAll.mockResolvedValue([other, app]);
    const data = { kind: 'kudos', householdId: 'h1' };

    const notification = await dispatchClick(data);
    expect(notification.close).toHaveBeenCalled();
    expect(worker.self.clients.matchAll).toHaveBeenCalledWith({
      type: 'window',
      includeUncontrolled: true,
    });
    expect(app.postMessage).toHaveBeenCalledWith({ type: 'homy:notification-tap', data });
    expect(app.focus).toHaveBeenCalled();
    expect(other.postMessage).not.toHaveBeenCalled();
    expect(worker.self.clients.openWindow).not.toHaveBeenCalled();
  });

  it('still delivers the tap when the browser refuses the focus', async () => {
    const app = windowClient(`${APP_ORIGIN}/`);
    app.focus.mockRejectedValue(new TypeError('not allowed'));
    worker.self.clients.matchAll.mockResolvedValue([app]);

    await dispatchClick({ kind: 'pass' });
    expect(app.postMessage).toHaveBeenCalled();
  });

  it('opens the app with the data in the address when no window is open', async () => {
    const data = { kind: 'activity', householdId: 'h1', logId: 'l1' };
    await dispatchClick(data);

    const url = worker.self.clients.openWindow.mock.calls[0]?.[0] ?? '';
    expect(url.startsWith('/?notification=')).toBe(true);
    const param = new URL(url, APP_ORIGIN).searchParams.get('notification');
    expect(JSON.parse(param ?? '')).toEqual(data);
  });

  it('opens Home plainly for a notification without data', async () => {
    await dispatchClick(undefined);
    expect(worker.self.clients.openWindow).toHaveBeenCalledWith('/');
  });
});

/**
 * The registration side (`src/lib/service-worker.web.ts`). Module state is the
 * point of that file — one registration per page load — so every case imports
 * it fresh.
 */
describe('registering the service worker (web)', () => {
  const registration = { pushManager: {} };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  async function load(options: { dev: boolean; navigator: unknown }) {
    vi.stubGlobal('__DEV__', options.dev);
    vi.stubGlobal('navigator', options.navigator);
    return import('../src/lib/service-worker.web');
  }

  it('registers /sw.js for the whole origin, once, and hands back the active registration', async () => {
    const register = vi.fn(async () => registration);
    const sw = await load({
      dev: false,
      navigator: { serviceWorker: { register, ready: Promise.resolve(registration) } },
    });

    sw.registerServiceWorker();
    sw.registerServiceWorker();
    expect(await sw.serviceWorkerRegistration()).toBe(registration);
    expect(register).toHaveBeenCalledTimes(1);
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
  });

  it('never registers in development, where the bundle is not hashed', async () => {
    const register = vi.fn(async () => registration);
    const sw = await load({
      dev: true,
      navigator: { serviceWorker: { register, ready: Promise.resolve(registration) } },
    });

    expect(await sw.serviceWorkerRegistration()).toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it('answers null in a browser without service workers', async () => {
    const sw = await load({ dev: false, navigator: {} });
    expect(await sw.serviceWorkerRegistration()).toBeNull();
  });

  it('answers null rather than throwing when registration fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const register = vi.fn(async () => {
      throw new DOMException('insecure', 'SecurityError');
    });
    const sw = await load({
      dev: false,
      navigator: { serviceWorker: { register, ready: new Promise(() => undefined) } },
    });

    expect(await sw.serviceWorkerRegistration()).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
