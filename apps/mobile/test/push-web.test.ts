import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../src/lib/trpc';

/**
 * `src/lib/push.web.ts` — Web Push from the browser's side.
 *
 * None of it can run for real on this machine: there is no push service, no
 * permission prompt and no iPhone. What *can* be pinned is everything the file
 * decides around those — which sentence a browser gets, when the prompt may be
 * shown, what reaches the API, what a sign-out drops, and how a tapped
 * notification gets back into the app — against a browser faked just far
 * enough to answer.
 *
 * `./service-worker` is mocked: in the app it resolves to the `.web.ts` half,
 * which has its own tests in `service-worker.test.ts`.
 */

const serviceWorker = vi.hoisted(() => ({
  serviceWorkerRegistration: vi.fn<() => Promise<unknown>>(),
}));
vi.mock('../src/lib/service-worker', () => serviceWorker);

const push = await import('../src/lib/push.web');

const KEY = Uint8Array.from([4, ...Array.from({ length: 64 }, (_, i) => i)]);
const PUBLIC_KEY = Buffer.from(KEY).toString('base64url');
const OTHER_KEY = Uint8Array.from([4, ...Array.from({ length: 64 }, () => 7)]);

const DESKTOP_CHROME =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36';
const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_SAFARI =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';

function fakeSubscription(endpoint: string, key: Uint8Array | null = KEY) {
  return {
    endpoint,
    options: { applicationServerKey: key === null ? null : key.slice().buffer },
    toJSON: () => ({
      endpoint,
      expirationTime: null,
      keys: { p256dh: `p256dh-of-${endpoint}`, auth: `auth-of-${endpoint}` },
    }),
    unsubscribe: vi.fn(async () => true),
  };
}

type FakeSubscription = ReturnType<typeof fakeSubscription>;

interface BrowserOptions {
  readonly userAgent?: string;
  readonly standalone?: boolean;
  readonly maxTouchPoints?: number;
  readonly displayStandalone?: boolean;
  /** Which of the three Web Push pieces exist. */
  readonly serviceWorker?: boolean;
  readonly pushManager?: boolean;
  readonly notification?: boolean;
  readonly permission?: NotificationPermission;
  readonly href?: string;
}

/** A browser, faked just far enough for `push.web.ts`. */
function fakeBrowser(options: BrowserOptions = {}) {
  const listeners = new Set<(event: { data: unknown }) => void>();
  const container = {
    addEventListener: vi.fn((_type: string, listener: (event: { data: unknown }) => void) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: (event: { data: unknown }) => void) => {
      listeners.delete(listener);
    }),
    startMessages: vi.fn(),
  };
  const manager = {
    getSubscription: vi.fn<() => Promise<FakeSubscription | null>>(async () => null),
    subscribe: vi.fn(async (_options: { applicationServerKey: Uint8Array }) =>
      fakeSubscription('https://fcm.googleapis.com/fcm/send/new'),
    ),
  };
  const notification = {
    permission: options.permission ?? 'default',
    requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
  };
  const location = { href: options.href ?? 'https://app.example.org/' };
  const history = {
    state: { router: 'state' },
    replaceState: vi.fn((_state: unknown, _title: string, url: string) => {
      location.href = new URL(url, location.href).href;
    }),
  };

  const nav: Record<string, unknown> = {
    userAgent: options.userAgent ?? DESKTOP_CHROME,
    maxTouchPoints: options.maxTouchPoints ?? 0,
  };
  if (options.standalone !== undefined) nav.standalone = options.standalone;
  if (options.serviceWorker ?? true) nav.serviceWorker = container;

  const win: Record<string, unknown> = {
    location,
    history,
    matchMedia: (query: string) => ({
      matches: query === '(display-mode: standalone)' && options.displayStandalone === true,
    }),
  };
  if (options.pushManager ?? true) win.PushManager = class {};
  if (options.notification ?? true) {
    win.Notification = notification;
    vi.stubGlobal('Notification', notification);
  }

  vi.stubGlobal('navigator', nav);
  vi.stubGlobal('window', win);
  serviceWorker.serviceWorkerRegistration.mockResolvedValue({ pushManager: manager });

  return {
    manager,
    notification,
    container,
    history,
    location,
    postFromWorker: (data: unknown) => {
      for (const listener of listeners) listener({ data });
    },
  };
}

function fakeClient(publicKey: string | null | Error = PUBLIC_KEY) {
  const client = {
    me: {
      webPushConfig: {
        query: vi.fn(async () => {
          if (publicKey instanceof Error) throw publicKey;
          return { publicKey };
        }),
      },
      registerWebPush: { mutate: vi.fn(async (_input: unknown) => undefined) },
      unregisterWebPush: { mutate: vi.fn(async (_input: unknown) => undefined) },
    },
  };
  return { client, api: client as unknown as ApiClient };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('what a browser can do (readPushAvailability)', () => {
  it('is available with Web Push, an active worker and a server key', async () => {
    fakeBrowser();
    expect(await push.readPushAvailability(fakeClient().api)).toBe('available');
  });

  it('says so separately when the server has Web Push off', async () => {
    fakeBrowser();
    expect(await push.readPushAvailability(fakeClient(null).api)).toBe('server_disabled');
  });

  it('does not guess when the server could not be asked', async () => {
    fakeBrowser();
    expect(await push.readPushAvailability(fakeClient(new Error('offline')).api)).toBeNull();
  });

  it('is unsupported in a browser missing any piece of Web Push', async () => {
    for (const missing of ['serviceWorker', 'pushManager', 'notification'] as const) {
      fakeBrowser({ [missing]: false });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('unsupported');
    }
  });

  it('is unsupported without an active worker (development, a failed registration)', async () => {
    fakeBrowser();
    serviceWorker.serviceWorkerRegistration.mockResolvedValue(null);
    expect(await push.readPushAvailability(fakeClient().api)).toBe('unsupported');
  });

  describe('an iPhone or iPad', () => {
    const tab = { pushManager: false, notification: false } as const;

    it('in a Safari tab needs Homy on the Home Screen', async () => {
      fakeBrowser({ ...tab, userAgent: IPHONE_SAFARI, standalone: false });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('needs_home_screen');
    });

    it('is recognised by its user agent when `navigator.standalone` is absent', async () => {
      fakeBrowser({ ...tab, userAgent: IPHONE_SAFARI });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('needs_home_screen');
    });

    it('is recognised as an iPad even though it reports itself as a Mac', async () => {
      fakeBrowser({ ...tab, userAgent: IPAD_SAFARI, maxTouchPoints: 5 });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('needs_home_screen');
    });

    it('already on the Home Screen but without Web Push (older iOS) is plainly unsupported', async () => {
      fakeBrowser({ ...tab, userAgent: IPHONE_SAFARI, standalone: true });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('unsupported');
      fakeBrowser({ ...tab, userAgent: IPHONE_SAFARI, displayStandalone: true });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('unsupported');
    });

    it('is told nothing about iPhones on a desktop without push', async () => {
      fakeBrowser({ ...tab, userAgent: IPAD_SAFARI, maxTouchPoints: 0 });
      expect(await push.readPushAvailability(fakeClient().api)).toBe('unsupported');
    });
  });

  it('never asks the server before the browser has answered', async () => {
    fakeBrowser({ pushManager: false, notification: false, userAgent: IPHONE_SAFARI });
    const { client, api } = fakeClient();
    await push.readPushAvailability(api);
    expect(client.me.webPushConfig.query).not.toHaveBeenCalled();
  });
});

describe('the permission', () => {
  it('maps the browser’s three answers onto the app’s shape', async () => {
    fakeBrowser({ permission: 'granted' });
    expect(await push.readPushPermission()).toEqual({ granted: true, canAskAgain: false });
    fakeBrowser({ permission: 'denied' });
    expect(await push.readPushPermission()).toEqual({ granted: false, canAskAgain: false });
    fakeBrowser({ permission: 'default' });
    expect(await push.readPushPermission()).toEqual({ granted: false, canAskAgain: true });
  });

  it('is unreadable in a browser without Web Push', async () => {
    fakeBrowser({ pushManager: false });
    expect(await push.readPushPermission()).toBeNull();
    expect(await push.requestPushPermission()).toBeNull();
  });

  it('is requested synchronously, while the tap that asked is still being handled', async () => {
    const browser = fakeBrowser();
    const pending = push.requestPushPermission();
    // Nothing awaited yet: Safari would already have refused a later call.
    expect(browser.notification.requestPermission).toHaveBeenCalledTimes(1);
    expect(await pending).toEqual({ granted: true, canAskAgain: false });
  });

  it('is never asked for on launch, and a refusal has no settings page to open', () => {
    expect(push.PUSH_PROMPT_NEEDS_TAP).toBe(true);
    expect(push.CAN_OPEN_PUSH_SETTINGS).toBe(false);
    // Unknown until runtime, so the exported HTML and the first render agree.
    expect(push.KNOWN_PUSH_AVAILABILITY).toBeNull();
  });
});

describe('subscribing and registering (obtainPushAddress)', () => {
  it('subscribes with the server key and registers exactly what the API accepts', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    const { client, api } = fakeClient();

    const address = await push.obtainPushAddress(api);
    expect(address?.id).toBe('https://fcm.googleapis.com/fcm/send/new');
    expect(browser.manager.subscribe).toHaveBeenCalledTimes(1);
    const options = browser.manager.subscribe.mock.calls[0]?.[0];
    expect(options).toMatchObject({ userVisibleOnly: true });
    expect([...(options?.applicationServerKey ?? [])]).toEqual([...KEY]);

    await address?.register();
    // No `expirationTime`: `toJSON()` is narrowed to the procedure's input.
    expect(client.me.registerWebPush.mutate).toHaveBeenCalledWith({
      endpoint: 'https://fcm.googleapis.com/fcm/send/new',
      keys: {
        p256dh: 'p256dh-of-https://fcm.googleapis.com/fcm/send/new',
        auth: 'auth-of-https://fcm.googleapis.com/fcm/send/new',
      },
    });
  });

  it('reuses a subscription made with the same key, without subscribing again', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    browser.manager.getSubscription.mockResolvedValue(fakeSubscription('https://push/kept'));

    const address = await push.obtainPushAddress(fakeClient().api);
    expect(address?.id).toBe('https://push/kept');
    expect(browser.manager.subscribe).not.toHaveBeenCalled();
  });

  it('keeps a subscription whose key the browser does not report', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    browser.manager.getSubscription.mockResolvedValue(fakeSubscription('https://push/old', null));

    expect((await push.obtainPushAddress(fakeClient().api))?.id).toBe('https://push/old');
    expect(browser.manager.subscribe).not.toHaveBeenCalled();
  });

  it('re-subscribes when the server has rotated its key, and forgets the old endpoint', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    const stale = fakeSubscription('https://push/stale', OTHER_KEY);
    browser.manager.getSubscription.mockResolvedValue(stale);
    const { client, api } = fakeClient();

    const address = await push.obtainPushAddress(api);
    expect(stale.unsubscribe).toHaveBeenCalled();
    expect(client.me.unregisterWebPush.mutate).toHaveBeenCalledWith({
      endpoint: 'https://push/stale',
    });
    expect(browser.manager.subscribe).toHaveBeenCalledTimes(1);
    expect(address?.id).toBe('https://fcm.googleapis.com/fcm/send/new');
  });

  it('has nothing to register when the server has Web Push off', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    expect(await push.obtainPushAddress(fakeClient(null).api)).toBeNull();
    expect(browser.manager.subscribe).not.toHaveBeenCalled();
  });

  it('has nothing to register without the permission', async () => {
    const browser = fakeBrowser({ permission: 'default' });
    expect(await push.obtainPushAddress(fakeClient().api)).toBeNull();
    expect(browser.manager.subscribe).not.toHaveBeenCalled();
  });

  it('answers null rather than throwing when the push service refuses', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    browser.manager.subscribe.mockRejectedValue(new DOMException('no', 'AbortError'));
    expect(await push.obtainPushAddress(fakeClient().api)).toBeNull();
  });
});

describe('signing out (releasePushAddress)', () => {
  it('unregisters the endpoint and drops the browser’s subscription', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    const current = fakeSubscription('https://push/mine');
    browser.manager.getSubscription.mockResolvedValue(current);
    const { client, api } = fakeClient();

    await push.releasePushAddress(api, 'https://push/mine');
    expect(client.me.unregisterWebPush.mutate).toHaveBeenCalledWith({
      endpoint: 'https://push/mine',
    });
    await vi.waitFor(() => expect(current.unsubscribe).toHaveBeenCalled());
  });

  it('leaves a subscription alone that is not the one registered', async () => {
    const browser = fakeBrowser({ permission: 'granted' });
    const other = fakeSubscription('https://push/someone-else');
    browser.manager.getSubscription.mockResolvedValue(other);

    await push.releasePushAddress(fakeClient().api, 'https://push/mine');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(other.unsubscribe).not.toHaveBeenCalled();
  });

  it('never waits on the worker, which may never become ready', async () => {
    fakeBrowser({ permission: 'granted' });
    serviceWorker.serviceWorkerRegistration.mockReturnValue(new Promise(() => undefined));
    const { client, api } = fakeClient();

    await push.releasePushAddress(api, 'https://push/mine');
    expect(client.me.unregisterWebPush.mutate).toHaveBeenCalled();
  });
});

describe('a tapped notification', () => {
  let browser: ReturnType<typeof fakeBrowser>;

  beforeEach(() => {
    browser = fakeBrowser({
      href: `https://app.example.org/?from=shortcut&notification=${encodeURIComponent(
        JSON.stringify({ kind: 'reminder', householdId: 'h1' }),
      )}#top`,
    });
  });

  it('that opened the window is read from the address bar once, then removed', async () => {
    expect(await push.consumeInitialNotification()).toEqual({
      kind: 'reminder',
      householdId: 'h1',
    });
    expect(browser.history.replaceState).toHaveBeenCalledWith(
      { router: 'state' },
      '',
      '/?from=shortcut#top',
    );
    expect(await push.consumeInitialNotification()).toBeNull();
  });

  it('with an unreadable payload is still removed, and routes nowhere', async () => {
    browser.location.href = 'https://app.example.org/?notification=%7Bnot-json';
    expect(await push.consumeInitialNotification()).toBeNull();
    expect(browser.location.href).toBe('https://app.example.org/');
  });

  it('is nothing on an ordinary launch, and the address bar is left alone', async () => {
    browser.location.href = 'https://app.example.org/stats';
    expect(await push.consumeInitialNotification()).toBeNull();
    expect(browser.history.replaceState).not.toHaveBeenCalled();
  });

  it('in an open window arrives as a message from the worker', () => {
    const onTapped = vi.fn();
    const unsubscribe = push.subscribeToNotificationTaps(onTapped);
    expect(browser.container.startMessages).toHaveBeenCalled();

    browser.postFromWorker({ type: 'homy:notification-tap', data: { kind: 'kudos' } });
    browser.postFromWorker({ type: 'something-else', data: { kind: 'pass' } });
    browser.postFromWorker('homy:notification-tap');
    expect(onTapped).toHaveBeenCalledTimes(1);
    expect(onTapped).toHaveBeenCalledWith({ kind: 'kudos' });

    unsubscribe();
    unsubscribe();
    browser.postFromWorker({ type: 'homy:notification-tap', data: {} });
    expect(onTapped).toHaveBeenCalledTimes(1);
  });
});
