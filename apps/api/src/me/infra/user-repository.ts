import { eq } from 'drizzle-orm';
import { user } from '../../platform/db/schema.js';
import type { Database } from '../../platform/db/types.js';
import type { UserPatch, UserProfile, UserRepository } from '../application/ports.js';

const profileColumns = {
  id: user.id,
  name: user.name,
  email: user.email,
  avatarKey: user.avatarKey,
  avatarColor: user.avatarColor,
  locale: user.locale,
};

function first<T>(rows: T[]): T | null {
  return rows[0] ?? null;
}

export function createUserRepository(db: Database): UserRepository {
  return {
    async findById(id): Promise<UserProfile | null> {
      return first(await db.select(profileColumns).from(user).where(eq(user.id, id)).limit(1));
    },

    async update(id, patch: UserPatch): Promise<UserProfile | null> {
      if (Object.keys(patch).length === 0) return this.findById(id);
      return first(
        await db.update(user).set(patch).where(eq(user.id, id)).returning(profileColumns),
      );
    },
  };
}
