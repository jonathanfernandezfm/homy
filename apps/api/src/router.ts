import { activityRouter } from './activity/router.js';
import { choresRouter } from './chores/router.js';
import { householdsRouter } from './households/router.js';
import { meRouter } from './me/router.js';
import { notificationsRouter } from './notifications/router.js';
import { createCallerFactory, router } from './platform/trpc.js';
import { pointsRouter } from './points/router.js';

import { tasksRouter } from './schedule/router.js';
import { statsRouter } from './stats/router.js';
import { trackingRouter } from './tracking/router.js';

export const appRouter = router({
  me: meRouter,
  households: householdsRouter,
  chores: choresRouter,
  tasks: tasksRouter,
  tracking: trackingRouter,
  points: pointsRouter,
  activity: activityRouter,
  stats: statsRouter,
  notifications: notificationsRouter,
});

/** The mobile app imports this type only — never the implementation. */
export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
