import type { Auth } from './auth.js';

/**
 * The bridge between better-auth and tRPC: a request either carries a valid
 * session cookie (or bearer token, for the Expo client) or it is anonymous.
 */
export async function resolveUserId(auth: Auth, headers: Headers): Promise<string | null> {
  const result = await auth.api.getSession({ headers });
  return result?.user.id ?? null;
}
