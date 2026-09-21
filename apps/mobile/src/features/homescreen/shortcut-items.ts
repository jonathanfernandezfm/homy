import { buildChoreLogLink, isPathSafeId } from '../../lib/deep-links';
import { DEFAULT_INTENT_PATH, resolveNativeIntent } from '../../lib/native-intent';

/**
 * What a long press on the Homy icon offers (spec §6: "Scan sticker" + the top
 * three favourites), and where the chosen one is allowed to land.
 *
 * Android calls them shortcuts and iOS calls them quick actions; both are a
 * short ordered list with a hard cap, and both hand the chosen one back to the
 * app as a small bag of parameters. So the list is built here, as data, and
 * `lib/quick-actions.ts` is left with nothing but the calls that publish it and
 * listen for it.
 *
 * A chore shortcut carries the same `homy://log/<id>?source=widget` link a
 * widget tile does, and is read back through the same `resolveNativeIntent`.
 * That is the point: the set of screens a shortcut can reach is exactly the set
 * every other outside opener can reach, and adding one later cannot quietly
 * widen it. The scanner is the one exception, and it is an explicit, named one —
 * see `SCAN_HREF`.
 */

export interface ShortcutItem {
  /** Stable across launches, so the launcher replaces rather than duplicates. */
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  /**
   * The painted tile the launcher draws beside the title, as an Android
   * resource name (`SHORTCUT_ICONS`). Data rather than a lookup in
   * `lib/home-screen.ts`, because which picture a slot gets is part of what the
   * menu *is* — and it is then testable without a launcher.
   */
  readonly icon: string;
  readonly params: { readonly href: string };
}

/**
 * The four shortcut icons, by the resource name Android resolves them under.
 *
 * They are generated from `assets/shortcuts/*.png` by the `expo-quick-actions`
 * config plugin, whose `androidIcons` keys in `app.config.ts` are these exact
 * strings — the plugin names the mipmap it writes after the key, and the native
 * side then looks the published `icon` up with `Resources.getIdentifier`. Hence
 * lowercase `[a-z0-9_]`: a hyphen or a capital is not a resource name, and the
 * only symptom would be a shortcut with no picture.
 *
 * The three chore slots are generic on purpose. Which chore sits in slot one
 * changes with the household, so the art says "a chore", not "the dishes"; the
 * chore's own painted icon is not reachable here (it would have to be a
 * drawable, not a bundled asset).
 */
export const SHORTCUT_ICONS = {
  scan: 'shortcut_scan',
  chores: ['shortcut_chore_1', 'shortcut_chore_2', 'shortcut_chore_3'],
} as const satisfies { readonly scan: string; readonly chores: readonly string[] };

/** Android and iOS both allow four; spec §6 asks for exactly four. */
export const SHORTCUT_LIMIT = 4;

/** The chore shortcuts, at most three, leaving room for the scanner. */
export const SHORTCUT_CHORE_LIMIT = SHORTCUT_LIMIT - 1;

/**
 * The scanner's own href, and deliberately an in-app path rather than a
 * `homy://` URL.
 *
 * `homy://scan` is **not** a shape `resolveNativeIntent` lets in from outside,
 * and it must not become one: the camera is an in-app place, and a web page
 * that could open it would be an unpleasant surprise. A shortcut is not
 * "outside" in that sense — this app wrote the list itself — so the scanner is
 * named as the one literal this resolver recognises, and everything else still
 * has to earn its way through the ordinary door.
 */
export const SCAN_HREF = '/scan';

export const SCAN_SHORTCUT_ID = 'scan';

export interface ShortcutChore {
  readonly id: string;
  readonly name: string;
  readonly pointsLabel: string;
}

export interface BuildShortcutsInput {
  readonly scanTitle: string;
  readonly scanSubtitle: string;
  /** Already ordered and already reduced (`widget-snapshot.ts` picks them). */
  readonly chores: readonly ShortcutChore[];
}

/**
 * The scanner first, then the chores.
 *
 * The scanner leads because it is the one entry worth something when the phone
 * has just been picked up and no chore has been chosen yet, and because it is
 * the only one that still means what it says when the household changes
 * underneath the list. Android draws the menu upwards from the icon, so "first"
 * here is also the one nearest the finger.
 */
export function buildShortcutItems(input: BuildShortcutsInput): readonly ShortcutItem[] {
  const items: ShortcutItem[] = [
    {
      id: SCAN_SHORTCUT_ID,
      title: input.scanTitle,
      subtitle: input.scanSubtitle,
      icon: SHORTCUT_ICONS.scan,
      params: { href: SCAN_HREF },
    },
  ];

  for (const chore of input.chores.slice(0, SHORTCUT_CHORE_LIMIT)) {
    // A chore whose id cannot stand in a URL has no link to offer, and a
    // shortcut that does nothing is worse than one that is not there.
    if (!isPathSafeId(chore.id)) continue;
    // By the slot the chore actually lands in, not by its place in the list it
    // came from: a dropped id must not leave a gap in the painted set. The
    // slice above caps the loop at three, so the `??` is unreachable —
    // `noUncheckedIndexedAccess` simply cannot see that.
    const slot = items.length - 1;
    items.push({
      id: `chore-${chore.id}`,
      title: chore.name,
      subtitle: chore.pointsLabel,
      icon: SHORTCUT_ICONS.chores[slot] ?? SHORTCUT_ICONS.chores[0],
      params: { href: buildChoreLogLink(chore.id) },
    });
  }

  return items.slice(0, SHORTCUT_LIMIT);
}

/**
 * Where a chosen shortcut lands.
 *
 * Pure and total, in the shape of `lib/native-intent.ts` and
 * `features/notifications/notification-route.ts`, and for the same reason: the
 * bag comes back through the operating system, which kept it across reboots and
 * app updates, so a shortcut pinned by an older build can name anything at all.
 * Every input — a missing bag, an array, a path from a build that has since
 * dropped the screen — produces a path this build owns.
 */
export function resolveShortcutPath(action: unknown): string {
  const bag = asBag(action);
  const params = asBag(bag?.params);
  const href = params?.href;
  if (typeof href !== 'string') return DEFAULT_INTENT_PATH;
  if (href === SCAN_HREF) return SCAN_HREF;
  return resolveNativeIntent(href).path;
}

function asBag(value: unknown): Record<string, unknown> | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}
