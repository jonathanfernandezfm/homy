import { z } from 'zod';
import { authedProcedure, idSchema, memberProcedure, router } from '../platform/trpc.js';
import { listTasks } from './application/list-tasks.js';
import { passTask } from './application/pass-task.js';
import { planDay } from './application/plan-day.js';

/** More chores than any household plans into one day; bounds the locks one call takes. */
const PLAN_DAY_MAX_CHORES = 100;

export const tasksRouter = router({
  list: memberProcedure.query(({ ctx, input }) =>
    listTasks(ctx.deps, { householdId: input.householdId, memberId: ctx.member.id }),
  ),

  // A task id carries its own household, so membership is proven inside the
  // use-case rather than taken from the caller.
  pass: authedProcedure
    .input(z.object({ taskId: idSchema }))
    .mutation(({ ctx, input }) => passTask(ctx.deps, { taskId: input.taskId, userId: ctx.userId })),

  planDay: memberProcedure
    .input(
      z.object({
        assigneeId: idSchema,
        choreIds: z.array(idSchema).min(1).max(PLAN_DAY_MAX_CHORES),
      }),
    )
    .mutation(({ ctx, input }) =>
      planDay(ctx.deps, {
        householdId: input.householdId,
        plannerMemberId: ctx.member.id,
        assigneeId: input.assigneeId,
        choreIds: input.choreIds,
      }),
    ),
});
