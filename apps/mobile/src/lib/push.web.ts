import type {
  NotificationPayload,
  PushAddress,
  PushAvailability,
  PushPermission,
  PushTokenPlatform,
  Unsubscribe,
} from './push-types';
import { serviceWorkerRegistration } from './service-worker';
import type { ApiClient } from './trpc';

/**
 * Push, in a browser: standard Web Push, delivered to `public/sw.js`.
 *
 * The phone build's nudges travel through Expo's push service; a browser has
 * no Expo token, so this half subscribes through the browser's own push
 * service (`PushManager`) with the API's VAPID public key, and hands the
 * resulting subscription to `me.registerWebPush`. The API then sends to both
 * kinds of address alike. On an iPhone this is the *only* way to be nudged:
 * there is no native iOS build, and Safari gives Web Push to a home-screen app.
 *
 * Three rules shape everything below:
 *
 * - **Nothing is read at module scope.** The web build is also rendered in
 *   Node at export time (`web.output: 'static'`), where there is no
 *   `navigator` and no `Notification`; a constant computed here would differ
 *   between the exported HTML and the hydrating page. Every capability is read
 *   when a function is called, from an effect or a tap.
 * - **The permission prompt only ever comes from a tap.** Safari refuses
 *   `Notification.requestPermission()` outside a user gesture, and every
 *   browser has learned to distrust a site that asks on load — so there is no
 *   ask-on-launch here (`PUSH_PROMPT_NEEDS_TAP`).
 * - **It never throws.** Like `push.ts`, every failure is "no nudges on this
 *   device right now", never an error on screen.
 *
 * The two files are each other's mirror: same exports, same shapes.
 */

/** This build has a push implementation; whether the browser does is `readPushAvailability`. */
export const CAN_RECEIVE_PUSH = true;

/**
 * Not knowable when the app is built — it depends on the browser, on whether
 * an iPhone opened Homy from its Home Screen, and on the server. `null` also
 * keeps the exported HTML and the first client render identical: both start
 * from "still finding out".
 */
export const KNOWN_PUSH_AVAILABILITY: PushAvailability | null = null;

/** Safari only shows the prompt from inside a tap; see the file comment. */
export const PUSH_PROMPT_NEEDS_TAP = true;

/**
 * A page cannot open the browser's (or the iPhone's) notification settings for
 * itself — `Linking.openSettings` does not exist in react-native-web — so a
 * refusal is explained in words instead of with a button.
 */
export const CAN_OPEN_PUSH_SETTINGS = false;

export const NOTIFICATION_CHANNEL_ID = 'default';

/** What `public/sw.js` posts to an open window of the app when a notification is tapped. */
const NOTIFICATION_TAP_MESSAGE = 'homy:notification-tap';

/** The query parameter `public/sw.js` opens a new window with when no window is open. */
const NOTIFICATION_QUERY_PARAM = 'notification';

export function pushPlatform(): PushTokenPlatform {
  return 'web';
}

export async function configurePush(): Promise<void> {
  // Nothing to configure: a browser has no channels, and the worker is
  // registered by the root layout (`service-worker.web.ts`).
}

/* ---------------------------------------------------------------- support */

/** The three pieces of Web Push. All present, or it cannot work here. */
function browserHasPush(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator &&
    typeof window !== 'undefined' &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function displayModeStandalone(): boolean {
  try {
    return window.matchMedia?.('(display-mode: standalone)').matches === true;
  } catch {
    return false;
  }
}

/**
 * Safari on an iPhone or iPad, in an ordinary tab — where iOS withholds
 * `PushManager` until the site is added to the Home Screen and opened from
 * there (iOS 16.4 and later).
 *
 * Only asked once push is already known to be missing, so it never has to be
 * precise about browsers that *do* have push. `navigator.standalone` is
 * Apple's own flag and the most direct answer; the user agent is the fallback,
 * including iPadOS, which reports itself as a Mac with a touch screen.
 */
function isIosBrowserTab(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return false;
  if (nav.standalone === false) return true;
  const agent = nav.userAgent ?? '';
  const ios =
    /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && (nav.maxTouchPoints ?? 0) > 1);
  return ios && !displayModeStandalone();
}

/**
 * The worker's push manager, or `null` when there will not be one: no Web Push
 * in this browser, or no active worker (development, a failed registration).
 */
async function pushManager(): Promise<PushManager | null> {
  if (!browserHasPush()) return null;
  const registration = await serviceWorkerRegistration();
  return registration?.pushManager ?? null;
}

/**
 * The server's VAPID public key: a string, `null` when the server has Web Push
 * off, or `undefined` when the question could not be asked (offline, a
 * session that just died).
 */
async function readPublicKey(client: ApiClient): Promise<string | null | undefined> {
  try {
    return (await client.me.webPushConfig.query()).publicKey;
  } catch {
    return undefined;
  }
}

/**
 * Whether this browser can be nudged, and if not, why — or `null` when it could
 * not be found out (the server did not answer), the same convention as
 * `readPushPermission`. The browser is asked before the server, so an iPhone
 * tab gets its explanation even when the API is unreachable.
 */
export async function readPushAvailability(client: ApiClient): Promise<PushAvailability | null> {
  if (!browserHasPush()) return isIosBrowserTab() ? 'needs_home_screen' : 'unsupported';
  if ((await pushManager()) === null) return 'unsupported';
  const publicKey = await readPublicKey(client);
  if (publicKey === undefined) return null;
  return publicKey === null ? 'server_disabled' : 'available';
}

/* ------------------------------------------------------------- permission */

/**
 * `Notification.permission` in the shape the rest of the app reads. A browser
 * that has been told "block" never shows the prompt again — only its own site
 * settings (or, for an iPhone home-screen app, Settings → Notifications) can
 * undo it.
 */
function permissionOf(value: NotificationPermission): PushPermission {
  return { granted: value === 'granted', canAskAgain: value === 'default' };
}

/** What the browser currently allows, or `null` when it has no Web Push at all. */
export async function readPushPermission(): Promise<PushPermission | null> {
  if (!browserHasPush()) return null;
  try {
    return permissionOf(Notification.permission);
  } catch {
    return null;
  }
}

/**
 * Puts the browser's prompt in front of the person. **Call it from a tap.**
 *
 * `Notification.requestPermission()` is the first thing this does, before any
 * `await`: Safari only honours the call while the tap that caused it is still
 * being handled, and one `await` earlier would be enough to lose it.
 */
export async function requestPushPermission(): Promise<PushPermission | null> {
  if (!browserHasPush()) return null;
  try {
    return permissionOf(await Notification.requestPermission());
  } catch {
    return null;
  }
}

/* ----------------------------------------------------------- subscription */

/** The VAPID key as bytes, which is what `PushManager.subscribe` wants. */
function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes.length > 0 ? bytes : null;
  } catch {
    return null;
  }
}

/**
 * Whether an existing subscription was made with `key`. One made with another
 * key belongs to a server that has since rotated its VAPID pair, and the push
 * service would refuse every message sent to it.
 *
 * A browser that does not report the key (`options` is missing from some older
 * engines) is taken at its word — resubscribing on every launch because the
 * answer is unknown would churn the endpoint for nothing.
 */
function madeWithKey(subscription: PushSubscription, key: Uint8Array): boolean {
  const current = subscription.options?.applicationServerKey;
  if (current === null || current === undefined) return true;
  const bytes = new Uint8Array(current);
  return bytes.length === key.length && bytes.every((byte, i) => byte === key[i]);
}

interface WebPushSubscriptionInput {
  readonly endpoint: string;
  readonly keys: { readonly p256dh: string; readonly auth: string };
}

/** `toJSON()` narrowed to exactly what `me.registerWebPush` accepts, or `null`. */
function subscriptionInput(subscription: PushSubscription): WebPushSubscriptionInput | null {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (typeof json.endpoint !== 'string' || typeof p256dh !== 'string' || typeof auth !== 'string') {
    return null;
  }
  return { endpoint: json.endpoint, keys: { p256dh, auth } };
}

/**
 * This browser's subscription, made or re-made with the server's current key
 * and ready to be registered through `me.registerWebPush` — or `null` when
 * there is none to be had (no Web Push here, no permission, server off, any
 * failure).
 *
 * Called on every launch with the permission granted, which is what keeps the
 * server in step when the browser rotates a subscription on its own: the next
 * launch finds the new endpoint and registers it (idempotently). That is also
 * why the worker has no `pushsubscriptionchange` handler — see `sw.js`.
 */
export async function obtainPushAddress(client: ApiClient): Promise<PushAddress | null> {
  try {
    const manager = await pushManager();
    if (manager === null || Notification.permission !== 'granted') return null;

    const publicKey = await readPublicKey(client);
    if (typeof publicKey !== 'string') return null;
    const key = decodeBase64Url(publicKey);
    if (key === null) return null;

    let subscription = await manager.getSubscription();
    if (subscription !== null && !madeWithKey(subscription, key)) {
      const stale = subscription.endpoint;
      await subscription.unsubscribe().catch(() => false);
      // Told explicitly: a message to a subscription made with the old key is
      // refused with a 403, which the API does not treat as "gone".
      await client.me.unregisterWebPush.mutate({ endpoint: stale }).catch(() => undefined);
      subscription = null;
    }
    subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey: key });

    const input = subscriptionInput(subscription);
    if (input === null) return null;
    return {
      id: input.endpoint,
      register: async () => {
        await client.me.registerWebPush.mutate(input);
      },
    };
  } catch {
    return null;
  }
}

/** Drops the browser's own subscription, if it is still the one registered. */
async function unsubscribeBrowser(endpoint: string): Promise<void> {
  try {
    const subscription = await (await pushManager())?.getSubscription();
    if (subscription?.endpoint === endpoint) await subscription.unsubscribe();
  } catch {
    // Best effort; the API side is what stops the nudges.
  }
}

/**
 * Sign-out: the API forgets the endpoint, and the browser drops the
 * subscription so nothing addressed to it can arrive for the next person.
 *
 * Only the API call is awaited — the same single wait as on a phone. Dropping
 * the browser's copy waits on the worker, which a sign-out must never do.
 */
export async function releasePushAddress(client: ApiClient, id: string): Promise<void> {
  void unsubscribeBrowser(id);
  await client.me.unregisterWebPush.mutate({ endpoint: id });
}

export function subscribeToTokenRotation(_onRotated: () => void): Unsubscribe {
  return () => {
    // A rotated subscription is picked up on the next launch
    // (`obtainPushAddress`); a page has no event for it.
  };
}

/* ----------------------------------------------------------------- tapping */

/**
 * Taps on a notification while a window of the app is open: `public/sw.js`
 * focuses it and posts the notification's `data`. Handed over raw and
 * untrusted, exactly like the native tap — `notification-route.ts` decides.
 */
export function subscribeToNotificationTaps(
  onTapped: (payload: NotificationPayload) => void,
): Unsubscribe {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => undefined;
  const container = navigator.serviceWorker;
  const listener = (event: MessageEvent) => {
    const message: unknown = event.data;
    if (message === null || typeof message !== 'object') return;
    if ((message as { type?: unknown }).type !== NOTIFICATION_TAP_MESSAGE) return;
    onTapped((message as { data?: unknown }).data ?? null);
  };
  container.addEventListener('message', listener);
  // Messages from the worker are held until the page opts in; setting
  // `onmessage` would do it implicitly, `addEventListener` does not.
  container.startMessages?.();
  return () => {
    container.removeEventListener('message', listener);
  };
}

/**
 * The tap that opened this window, when no window was open to focus:
 * `public/sw.js` opens `/?notification=<json>`.
 *
 * Read once and then removed from the address bar, so a reload — or a
 * home-screen app restoring its last URL — does not replay it. Unreadable JSON
 * is `null`: the window already opened on Home, which is where an unreadable
 * tap would have gone anyway.
 */
export async function consumeInitialNotification(): Promise<NotificationPayload | null> {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const raw = url.searchParams.get(NOTIFICATION_QUERY_PARAM);
    if (raw === null) return null;
    url.searchParams.delete(NOTIFICATION_QUERY_PARAM);
    // `history.state` kept as it is: the router keeps its own bookkeeping there.
    window.history.replaceState(
      window.history.state,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    return JSON.parse(raw) as NotificationPayload;
  } catch {
    return null;
  }
}
