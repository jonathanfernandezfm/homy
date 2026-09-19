import { z } from 'zod';
import { authedProcedure, memberProcedure, router } from '../platform/trpc.js';
import { listTasks } from './application/list-tasks.js';
import { passTask } from './application/pass-task.js';

export const tasksRouter = router({
  list: memberProcedure.query(({ ctx, input }) =>
    listTasks(ctx.deps, { householdId: input.householdId, memberId: ctx.member.id }),
  ),

  // A task id carries its own household, so membership is proven inside the
  // use-case rather than taken from the caller.
  pass: authedProcedure
    .input(z.object({ taskId: z.string().min(1) }))
    .mutation(({ ctx, input }) => passTask(ctx.deps, { taskId: input.taskId, userId: ctx.userId })),
});
