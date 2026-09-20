import { isPathSafeId } from '../../lib/deep-links';

/**
 * What the Android home-screen widget is allowed to know.
 *
 * A widget is drawn by a process with no session and no network: Android wakes
 * a headless JavaScript task, hands it a widget id, and expects a picture back
 * in a moment. So it cannot ask the API anything, and it must not be given the
 * means to — the session cookie stays in `expo-secure-store`, where only the
 * app's own auth client reaches it (`lib/auth-client.ts`).
 *
 * Instead the app writes down the little that the picture needs, whenever the
 * chore list changes, and the widget renders that. What is written down is the
 * whole of the exposure, so it is kept to the smallest set that can still draw
 * four tiles and open the right one:
 *
 * - chore **ids**, which are opaque and useless without a session (spec §4:
 *   `tracking.log` answers `chore_not_found` to anyone who is not an active
 *   member of the owning household);
 * - chore **names and points**, already translated and already worded, because
 *   the headless task has no i18n instance and must not start one;
 * - the household's name, for the widget's own heading.
 *
 * And what is deliberately **not** written: no session cookie, no push token, no
 * QR token. The sticker token is the unguessable capability printed on furniture
 * (spec §9); a second at-rest copy of it would buy the widget nothing that a
 * chore id does not already give it.
 *
 * Pure and total on the way back in: a snapshot written by an older build, a
 * half-written file, a value somebody edited — all of them read as "nothing to
 * draw" rather than as an exception in a task with no screen to report it on.
 */

/** Bumped whenever the shape below changes; an older snapshot is discarded. */
export const WIDGET_SNAPSHOT_VERSION = 1;

/** Four tiles is what a 2×2 widget holds, and what spec §6 asks for. */
export const WIDGET_CHORE_LIMIT = 4;

/** Guards against a pathological name making the stored value enormous. */
const MAX_LABEL_LENGTH = 120;

/** How far into a stored array it is worth looking for four readable chores. */
const CHORE_SCAN_BOUND = 32;

export interface WidgetChore {
  readonly id: string;
  /** Already translated for display (`lib/i18n/chore-name.ts`). */
  readonly name: string;
  /** Already worded, e.g. "10 pts". */
  readonly pointsLabel: string;
}

export interface WidgetSnapshotLabels {
  /** The widget's heading when there is no household name to use. */
  readonly title: string;
  /** What it says when there is nothing to show. */
  readonly empty: string;
}

export interface WidgetSnapshot {
  readonly version: number;
  readonly householdName: string | null;
  readonly chores: readonly WidgetChore[];
  readonly labels: WidgetSnapshotLabels;
}

/** A chore as the app holds it, before it is reduced to what the widget needs. */
export interface WidgetChoreInput {
  readonly id: string;
  readonly name: string;
  readonly pointsLabel: string;
  readonly isFavorite: boolean;
  /** The household's own ordering of its chores. */
  readonly sortOrder: number;
}

export interface BuildWidgetSnapshotInput {
  readonly householdName: string | null;
  readonly labels: WidgetSnapshotLabels;
  readonly chores: readonly WidgetChoreInput[];
}

/**
 * The four chores the widget shows: favourites first, then the household's own
 * order, which is the same ranking the quick-log grid reads top to bottom.
 *
 * "Most used" would be the better second key, and the API can compute it —
 * `stats.summary` counts logs per chore — but that is a second query on every
 * launch for a surface that shows four tiles, and a widget whose contents
 * reshuffle by themselves is a widget whose muscle memory is wrong. Favourites
 * are the household's own declaration of which chores matter, and they are free.
 */
export function buildWidgetSnapshot(input: BuildWidgetSnapshotInput): WidgetSnapshot {
  const chores = input.chores
    // A chore whose id cannot stand in a URL cannot be opened by a tile, and a
    // tile that does nothing is worse than one that is not there.
    .filter((chore) => isPathSafeId(chore.id))
    .slice()
    .sort(byFavouriteThenOrder)
    .slice(0, WIDGET_CHORE_LIMIT)
    .map(
      (chore): WidgetChore => ({
        id: chore.id,
        name: clamp(chore.name),
        pointsLabel: clamp(chore.pointsLabel),
      }),
    );

  return {
    version: WIDGET_SNAPSHOT_VERSION,
    householdName: input.householdName === null ? null : clamp(input.householdName),
    chores,
    labels: { title: clamp(input.labels.title), empty: clamp(input.labels.empty) },
  };
}

function byFavouriteThenOrder(left: WidgetChoreInput, right: WidgetChoreInput): number {
  if (left.isFavorite !== right.isFavorite) return left.isFavorite ? -1 : 1;
  return left.sortOrder - right.sortOrder;
}

function clamp(value: string): string {
  return value.length > MAX_LABEL_LENGTH ? value.slice(0, MAX_LABEL_LENGTH) : value;
}

export function serializeWidgetSnapshot(snapshot: WidgetSnapshot): string {
  return JSON.stringify(snapshot);
}

/**
 * Reads a stored snapshot back, or answers `null`.
 *
 * Every field is checked rather than trusted. This runs inside a headless task
 * where a throw is an Android crash report and nothing else, so malformed JSON,
 * a version from another build, a missing label and an array of numbers all
 * take the same exit.
 */
export function parseWidgetSnapshot(raw: string | null | undefined): WidgetSnapshot | null {
  if (typeof raw !== 'string' || raw.length === 0) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  const bag = asBag(parsed);
  if (bag === null || bag.version !== WIDGET_SNAPSHOT_VERSION) return null;

  const labels = asBag(bag.labels);
  const title = readText(labels?.title);
  const empty = readText(labels?.empty);
  if (title === null || empty === null) return null;

  const rawChores = Array.isArray(bag.chores) ? bag.chores : [];
  const chores: WidgetChore[] = [];
  // Bounded on both ends: at most four tiles come out, and at most `SCAN_BOUND`
  // entries are looked at on the way — so an unreadable entry costs a readable
  // one nothing, and an absurd array costs a headless task nothing either.
  for (const entry of rawChores.slice(0, CHORE_SCAN_BOUND)) {
    if (chores.length === WIDGET_CHORE_LIMIT) break;
    const chore = asBag(entry);
    const name = readText(chore?.name);
    const pointsLabel = readText(chore?.pointsLabel);
    if (chore === null || name === null || pointsLabel === null) continue;
    if (!isPathSafeId(chore.id)) continue;
    chores.push({ id: chore.id, name, pointsLabel });
  }

  return {
    version: WIDGET_SNAPSHOT_VERSION,
    householdName: readText(bag.householdName),
    chores,
    labels: { title, empty },
  };
}

function asBag(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function readText(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return null;
  return clamp(value);
}
