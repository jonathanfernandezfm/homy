import { generateInviteCode, type RandomIndex } from '@homy/domain';
import { isUniqueViolation } from '../../platform/db/errors.js';
import { AppError } from '../../platform/errors.js';

/** Eight random characters collide rarely; ten tries makes it a non-event. */
const MAX_ATTEMPTS = 10;

/**
 * Generates codes until one survives the unique constraint. Retrying beats
 * checking first, which would still race two households created at once.
 */
export async function withFreshInviteCode<T>(
  random: RandomIndex,
  write: (inviteCode: string) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    try {
      return await write(generateInviteCode(random));
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new AppError('CONFLICT', 'invite_code_unavailable');
}
