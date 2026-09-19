import { createChoreSeeder } from '../chores/infra/chore-seeder.js';
import { createHouseholdRepository } from '../households/infra/household-repository.js';
import { createMemberRepository } from '../households/infra/member-repository.js';
import { createUserRepository } from '../me/infra/user-repository.js';
import type { Database } from './db/types.js';
import type { Repositories } from './deps.js';

/** Binds every repository to one executor: a pool for reads, a transaction for writes. */
export function createRepositories(db: Database): Repositories {
  return {
    households: createHouseholdRepository(db),
    members: createMemberRepository(db),
    users: createUserRepository(db),
    chores: createChoreSeeder(db),
  };
}
