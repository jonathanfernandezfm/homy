import type { AppDeps } from '../platform/deps.js';
import { memberProcedure, router } from '../platform/trpc.js';
import type { ChangeSignal } from './application/change-signal.js';

/**
 * Membership is proven once, when the stream opens. A member removed while
 * connected is caught the next time a change touching members comes through —
 * which their removal itself produces — rather than on every signal.
 */
async function isStillMember(deps: AppDeps, memberId: string): Promise<boolean> {
  const member = await deps.repos.members.findById(memberId);
  return member !== null && member.leftAt === null;
}

export const realtimeRouter = router({
  /**
   * What to refetch, as it happens, for one household (SSE). Signals only:
   * the app refetches through the ordinary queries, so nothing crosses this
   * stream that those guards would not already hand the member.
   *
   * The session is also only checked when the stream opens; one revoked while
   * connected keeps receiving these bare signals until the app reconnects,
   * which it does on every return to the foreground.
   */
  events: memberProcedure.subscription(async function* ({
    ctx,
    input,
    signal,
  }): AsyncGenerator<ChangeSignal, void, undefined> {
    for await (const change of ctx.deps.realtime.listen(input.householdId, signal)) {
      if (change.scopes.includes('members') && !(await isStillMember(ctx.deps, ctx.member.id))) {
        return;
      }
      yield change;
    }
  }),
});
