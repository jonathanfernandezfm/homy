/**
 * The route group the app is currently showing, readable from outside React.
 *
 * The query cache outlives every component, so the handler it calls on an
 * `UNAUTHORIZED` cannot use `useSegments()` — and it must not replace the route
 * under somebody who is already on the sign-in screen. expo-router exposes the
 * current path through hooks only, so the gate (which reads it anyway) leaves
 * the latest value here.
 *
 * One value, written from one place. Anything more would be a second router.
 */

let latestSegment: string | undefined;

export function rememberRouteSegment(segment: string | undefined): void {
  latestSegment = segment;
}

export function currentRouteSegment(): string | undefined {
  return latestSegment;
}
