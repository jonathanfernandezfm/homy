import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildShortcutItems,
  resolveShortcutPath,
  SCAN_HREF,
  SHORTCUT_ICONS,
  SHORTCUT_LIMIT,
} from '../src/features/homescreen/shortcut-items';

const SCAN = { scanTitle: 'Scan a sticker', scanSubtitle: 'Point the camera at a chore' };
const TOKEN = 'a1B2c3D4e5F6g7H8';

describe('buildShortcutItems', () => {
  it('offers the scanner and the top three chores, in that order', () => {
    const items = buildShortcutItems({
      ...SCAN,
      chores: ['a', 'b', 'c', 'd', 'e'].map((id) => ({
        id,
        name: `Chore ${id}`,
        pointsLabel: '10 pts',
      })),
    });

    expect(items.map((item) => item.id)).toEqual(['scan', 'chore-a', 'chore-b', 'chore-c']);
    expect(items).toHaveLength(SHORTCUT_LIMIT);
    expect(items[0]?.params.href).toBe(SCAN_HREF);
    expect(items[1]?.params.href).toBe('hofy://log/a?source=widget');
  });

  it('still offers the scanner when there are no chores at all', () => {
    const items = buildShortcutItems({ ...SCAN, chores: [] });
    expect(items.map((item) => item.id)).toEqual(['scan']);
  });

  it('drops a chore whose id could not stand in a link', () => {
    const items = buildShortcutItems({
      ...SCAN,
      chores: [
        { id: '../../settings/profile', name: 'Nope', pointsLabel: '1 pt' },
        { id: 'ok-1', name: 'Yes', pointsLabel: '1 pt' },
      ],
    });
    expect(items.map((item) => item.id)).toEqual(['scan', 'chore-ok-1']);
  });

  it('gives the scanner its own icon and the chores one each, in slot order', () => {
    const items = buildShortcutItems({
      ...SCAN,
      chores: ['a', 'b', 'c'].map((id) => ({ id, name: `Chore ${id}`, pointsLabel: '10 pts' })),
    });

    expect(items.map((item) => item.icon)).toEqual([SHORTCUT_ICONS.scan, ...SHORTCUT_ICONS.chores]);
  });

  /**
   * The dropped chore is the interesting case: the icon belongs to the slot in
   * the menu, not to the chore's place in the list it arrived in, so a chore
   * that cannot stand in a link must not take its picture with it and leave the
   * second slot showing the third tile.
   */
  it('keeps the icons consecutive when a chore is dropped', () => {
    const items = buildShortcutItems({
      ...SCAN,
      chores: [
        { id: 'ok-1', name: 'Yes', pointsLabel: '1 pt' },
        { id: 'not a link', name: 'Nope', pointsLabel: '1 pt' },
        { id: 'ok-2', name: 'Yes', pointsLabel: '1 pt' },
      ],
    });

    expect(items.map((item) => item.icon)).toEqual([
      SHORTCUT_ICONS.scan,
      SHORTCUT_ICONS.chores[0],
      SHORTCUT_ICONS.chores[1],
    ]);
  });
});

/**
 * The icon names are Android resource names, and they are written twice: here,
 * on the items the app publishes at runtime, and in `app.config.ts`, where the
 * `expo-quick-actions` plugin is told which PNG to generate under each one. They
 * cannot share a constant — Expo loads the config file with no resolver for the
 * app's own source — so this holds them together, exactly as
 * `test/widget-config.test.ts` does for the widget's name.
 *
 * The failure it prevents is quiet: a shortcut with a title and no picture,
 * visible only on a device with the app installed.
 */
describe('the shortcut icons declared in app.config.ts', () => {
  const config = readFileSync(join(__dirname, '..', 'app.config.ts'), 'utf8');

  it('are generated under every name the app publishes', () => {
    for (const icon of [SHORTCUT_ICONS.scan, ...SHORTCUT_ICONS.chores]) {
      expect(config, icon).toContain(`${icon}: {`);
    }
  });

  it('are named the way Android reads a resource', () => {
    for (const icon of [SHORTCUT_ICONS.scan, ...SHORTCUT_ICONS.chores]) {
      expect(icon, icon).toMatch(/^[a-z][a-z0-9_]*$/);
    }
  });
});

/**
 * The launcher keeps a pinned shortcut across app updates and reboots, so the
 * bag that comes back can have been written by a build that no longer exists.
 * This is the same boundary `lib/native-intent.ts` guards, and it is tested the
 * same way: as "what a hostile entry gets".
 */
describe('resolveShortcutPath', () => {
  it('opens the scanner, which is the one in-app path it knows by name', () => {
    expect(resolveShortcutPath({ id: 'scan', params: { href: SCAN_HREF } })).toBe('/scan');
  });

  it('opens a chore through the very same door the widget uses', () => {
    expect(resolveShortcutPath({ params: { href: 'hofy://log/ok-1?source=widget' } })).toBe(
      '/log/ok-1?source=widget',
    );
  });

  it('sends everything it does not recognise home', () => {
    const hostile: unknown[] = [
      null,
      undefined,
      42,
      'a string',
      [],
      {},
      { params: null },
      { params: [] },
      { params: { href: null } },
      { params: { href: 42 } },
      // An in-app path is only honoured for the scanner; nothing else may name
      // one, or a stale shortcut could open a screen that has since moved.
      { params: { href: '/settings/profile' } },
      { params: { href: '/household/switch' } },
      { params: { href: 'hofy://settings/profile' } },
      { params: { href: 'hofy://log/../../settings?source=widget' } },
      // Without the attribution the app itself writes, it is not one of ours.
      { params: { href: 'hofy://log/ok-1' } },
      { params: { href: 'hofy://log/ok-1?source=app' } },
      { params: { href: 'https://evil.example/log/ok-1?source=widget' } },
      { params: { href: 'javascript:alert(1)' } },
    ];
    for (const action of hostile) {
      expect(resolveShortcutPath(action), JSON.stringify(action)).toBe('/');
    }
  });

  it('still lets a sticker link through, because that door was already open', () => {
    expect(resolveShortcutPath({ params: { href: `hofy://q/${TOKEN}` } })).toBe(
      `/q/${TOKEN}?source=qr`,
    );
  });
});
