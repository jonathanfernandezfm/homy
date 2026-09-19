import { createChoreRepository } from '../chores/infra/chore-repository.js';
import { createHouseholdRepository } from '../households/infra/household-repository.js';
import { createMemberRepository } from '../households/infra/member-repository.js';
import { createUserRepository } from '../me/infra/user-repository.js';
import { createPointsRepository } from '../points/infra/points-repository.js';
import { createTaskRepository } from '../schedule/infra/task-repository.js';
import { createChoreLogRepository } from '../tracking/infra/chore-log-repository.js';
import type { Database } from './db/types.js';
import type { Repositories } from './deps.js';

/** Binds every repository to one executor: a pool for reads, a transaction for writes. */
export function createRepositories(db: Database): Repositories {
  return {
    households: createHouseholdRepository(db),
    members: createMemberRepository(db),
    users: createUserRepository(db),
    chores: createChoreRepository(db),
    tasks: createTaskRepository(db),
    logs: createChoreLogRepository(db),
    points: createPointsRepository(db),
  };
}
