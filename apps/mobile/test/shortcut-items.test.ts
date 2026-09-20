import { describe, expect, it } from 'vitest';
import {
  buildShortcutItems,
  resolveShortcutPath,
  SCAN_HREF,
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
    expect(items[1]?.params.href).toBe('homy://log/a?source=widget');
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
    expect(resolveShortcutPath({ params: { href: 'homy://log/ok-1?source=widget' } })).toBe(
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
      { params: { href: 'homy://settings/profile' } },
      { params: { href: 'homy://log/../../settings?source=widget' } },
      // Without the attribution the app itself writes, it is not one of ours.
      { params: { href: 'homy://log/ok-1' } },
      { params: { href: 'homy://log/ok-1?source=app' } },
      { params: { href: 'https://evil.example/log/ok-1?source=widget' } },
      { params: { href: 'javascript:alert(1)' } },
    ];
    for (const action of hostile) {
      expect(resolveShortcutPath(action), JSON.stringify(action)).toBe('/');
    }
  });

  it('still lets a sticker link through, because that door was already open', () => {
    expect(resolveShortcutPath({ params: { href: `homy://q/${TOKEN}` } })).toBe(
      `/q/${TOKEN}?source=qr`,
    );
  });
});
