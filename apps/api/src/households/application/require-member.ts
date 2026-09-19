import type { Repositories } from '../../platform/deps.js';
import type { AppErrorReason } from '../../platform/errors.js';
import { notFound } from '../../platform/errors.js';
import type { MemberRecord } from './ports.js';

/**
 * The membership check for procedures that reach a household through something
 * else — a chore id, a QR token, a task id — so they cannot take `householdId`
 * from the caller and cannot rely on `memberProcedure`.
 *
 * A caller who is not an active member is told the thing does not exist, the
 * same answer an id nobody ever issued gets: otherwise the error itself would
 * confirm that another household owns that id (spec §9).
 */
export async function requireActiveMember(
  repos: Repositories,
  householdId: string,
  userId: string,
  missing: AppErrorReason,
): Promise<MemberRecord> {
  const member = await repos.members.findByHouseholdAndUser(householdId, userId);
  if (member === null || member.leftAt !== null) throw notFound(missing);
  return member;
}
