import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Everything Hofy remembers between launches that is *not* a secret: the active
 * household, the language somebody picked, whether they have seen the
 * notification primer. Session tokens go through `expo-secure-store` instead
 * (see `auth-client.ts`).
 *
 * `AsyncStorage` is backed by `localStorage` on web, so the dev preview
 * remembers the same things a device does.
 */

const PREFIX = 'hofy.';

export type StorageKey =
  | 'activeHouseholdId'
  | 'language'
  | 'notificationPrimerSeen'
  /**
   * What the Android home-screen widget draws
   * (`features/homescreen/widget-snapshot.ts`). Here rather than in the secure
   * store on purpose: the widget is rendered by a headless task that has no
   * session, and what it holds is four chore names — nothing that a session
   * could be reconstructed from.
   */
  | 'widgetSnapshot';

/**
 * Static web rendering (`web.output: 'static'` in `app.config.ts`) runs this
 * bundle in Node to produce the HTML shell — and there `AsyncStorage` reaches
 * for `window.localStorage`, which does not exist. The reads happen anyway,
 * because a persisted store rehydrates the moment its module is evaluated.
 *
 * So off the browser and off a device, storage is a Map that lives for the
 * length of the render and is thrown away with it. Nothing is lost: the HTML
 * shell carries no state, and the real values are read again in the browser.
 */
const HAS_HOST_STORAGE = typeof window !== 'undefined';

const ephemeral = new Map<string, string>();

async function getRaw(key: string): Promise<string | null> {
  if (!HAS_HOST_STORAGE) return ephemeral.get(key) ?? null;
  return AsyncStorage.getItem(key);
}

async function setRaw(key: string, value: string): Promise<void> {
  if (!HAS_HOST_STORAGE) {
    ephemeral.set(key, value);
    return;
  }
  await AsyncStorage.setItem(key, value);
}

async function removeRaw(key: string): Promise<void> {
  if (!HAS_HOST_STORAGE) {
    ephemeral.delete(key);
    return;
  }
  await AsyncStorage.removeItem(key);
}

function fullKey(key: StorageKey): string {
  return `${PREFIX}${key}`;
}

export async function readValue(key: StorageKey): Promise<string | null> {
  try {
    return await getRaw(fullKey(key));
  } catch {
    // A full disk or a locked keystore is not worth a crash: the app simply
    // starts as if it had never run before.
    return null;
  }
}

export async function writeValue(key: StorageKey, value: string): Promise<void> {
  try {
    await setRaw(fullKey(key), value);
  } catch {
    // Same reasoning: losing a preference is survivable, losing the screen is not.
  }
}

export async function removeValue(key: StorageKey): Promise<void> {
  try {
    await removeRaw(fullKey(key));
  } catch {
    // Ignored, as above.
  }
}

/** The `StateStorage` shape Zustand's `persist` middleware expects. */
export const zustandStorage = {
  getItem: (name: string): Promise<string | null> => getRaw(`${PREFIX}${name}`),
  setItem: (name: string, value: string): Promise<void> => setRaw(`${PREFIX}${name}`, value),
  removeItem: (name: string): Promise<void> => removeRaw(`${PREFIX}${name}`),
};
