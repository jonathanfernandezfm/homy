import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { AUTH_BASE_URL } from './env';

/**
 * The session lives in a cookie the API sets. On a device there is no cookie
 * jar, so `@better-auth/expo` keeps it in the OS keychain and replays it as a
 * `cookie` header; on web the browser already does exactly that and the plugin
 * steps aside (it checks `Platform.OS` itself).
 *
 * `expo-secure-store` has no web implementation, so the plugin is only wired up
 * off the web — otherwise the module would throw on import in the dev preview,
 * which is the one place this app is actually verified (spec §8).
 */

const IS_WEB = Platform.OS === 'web';

const expoPlugin = expoClient({
  scheme: 'homy',
  storagePrefix: 'homy',
  storage: SecureStore,
});

export const authClient = createAuthClient({
  baseURL: AUTH_BASE_URL,
  plugins: IS_WEB ? [] : [expoPlugin],
});

export type AuthClient = typeof authClient;
export type Session = AuthClient['$Infer']['Session'];

/**
 * The `cookie` header tRPC has to send with every request, or `null` when there
 * is nothing stored (anonymous, or on web where the browser attaches it).
 *
 * Read on every request rather than cached: signing in, signing out and a
 * silent session refresh all replace it, and a stale header is a silent 401.
 */
export async function sessionCookieHeader(): Promise<string | null> {
  if (IS_WEB) return null;
  const client = authClient as AuthClient & { getCookie?: () => Promise<string> };
  if (typeof client.getCookie !== 'function') return null;
  const cookie = await client.getCookie();
  return cookie.length > 0 ? cookie : null;
}
