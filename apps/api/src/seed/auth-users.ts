import type { Auth } from '../auth/auth.js';

export interface NewSeedUser {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/**
 * How the seed makes an account. It goes through better-auth rather than
 * inserting a `user` row, because a demo whose people cannot actually sign in
 * is not a demo of anything.
 */
export interface SeedUsers {
  create(user: NewSeedUser): Promise<{ readonly id: string }>;
}

export function createBetterAuthSeedUsers(auth: Auth): SeedUsers {
  return {
    async create({ name, email, password }) {
      const created = await auth.api.signUpEmail({ body: { name, email, password } });
      return { id: created.user.id };
    },
  };
}
