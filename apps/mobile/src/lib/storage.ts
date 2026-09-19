import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Everything Homy remembers between launches that is *not* a secret: the active
 * household, the language somebody picked, whether they have seen the
 * notification primer. Session tokens go through `expo-secure-store` instead
 * (see `auth-client.ts`).
 *
 * `AsyncStorage` is backed by `localStorage` on web, so the dev preview
 * remembers the same things a device does.
 */

const PREFIX = 'homy.';

export type StorageKey = 'activeHouseholdId' | 'language' | 'notificationPrimerSeen';

function fullKey(key: StorageKey): string {
  return `${PREFIX}${key}`;
}

export async function readValue(key: StorageKey): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(fullKey(key));
  } catch {
    // A full disk or a locked keystore is not worth a crash: the app simply
    // starts as if it had never run before.
    return null;
  }
}

export async function writeValue(key: StorageKey, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(fullKey(key), value);
  } catch {
    // Same reasoning: losing a preference is survivable, losing the screen is not.
  }
}

export async function removeValue(key: StorageKey): Promise<void> {
  try {
    await AsyncStorage.removeItem(fullKey(key));
  } catch {
    // Ignored, as above.
  }
}

/** The `StateStorage` shape Zustand's `persist` middleware expects. */
export const zustandStorage = {
  getItem: (name: string): Promise<string | null> => AsyncStorage.getItem(`${PREFIX}${name}`),
  setItem: (name: string, value: string): Promise<void> =>
    AsyncStorage.setItem(`${PREFIX}${name}`, value),
  removeItem: (name: string): Promise<void> => AsyncStorage.removeItem(`${PREFIX}${name}`),
};
