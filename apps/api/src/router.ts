import { householdsRouter } from './households/router.js';
import { meRouter } from './me/router.js';
import { createCallerFactory, router } from './platform/trpc.js';

export const appRouter = router({
  me: meRouter,
  households: householdsRouter,
});

/** The mobile app imports this type only — never the implementation. */
export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
