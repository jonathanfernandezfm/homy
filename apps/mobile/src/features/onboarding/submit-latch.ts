/**
 * One-attempt-at-a-time, for the two screens that create something.
 *
 * A mutation's own `isPending` is not enough. It goes false the moment the
 * server answers, but both onboarding screens keep working after that — they
 * wait for `households.list` to be refetched before navigating, because the
 * session gate routes on it. In that window the button is enabled again and a
 * second tap creates a second household.
 *
 * So the latch is held from the tap until the screen is done with the whole
 * sequence, navigation included, and is released only when the attempt failed
 * and the person may reasonably try again.
 *
 * A plain object rather than a hook: the guard is the part worth testing, and
 * it has nothing to do with React. Screens keep it in a `useRef`.
 */

export interface SubmitLatch {
  /** `true` when this caller has the attempt; `false` when somebody else does. */
  begin(): boolean;
  /** Hands it back, so a failed attempt can be tried again. */
  release(): void;
  isBusy(): boolean;
}

export function createSubmitLatch(): SubmitLatch {
  let busy = false;
  return {
    begin(): boolean {
      if (busy) return false;
      busy = true;
      return true;
    },
    release(): void {
      busy = false;
    },
    isBusy(): boolean {
      return busy;
    },
  };
}
