import { describe, expect, it } from 'vitest';
import { readChoreLogTarget } from '../src/features/logging/chore-log-input';

const CHORE = '0199f4c2-8a1e-7c31-9a2b-2f1d3e4a5b6c';

/**
 * `+native-intent` has already filtered anything the operating system delivered,
 * but the web build reaches this route by URL and nothing stops somebody typing
 * one. So the rule is applied again here rather than assumed — the same reason
 * `features/scan/scan-input.ts` re-reads a token the OS already approved.
 */
describe('readChoreLogTarget', () => {
  it('reads the link a widget tile or a shortcut wrote', () => {
    expect(readChoreLogTarget({ choreId: CHORE, source: 'widget' })).toEqual({
      kind: 'chore',
      choreId: CHORE,
      source: 'widget',
    });
  });

  it('takes the first value when the router hands over a repeated parameter', () => {
    expect(readChoreLogTarget({ choreId: [CHORE, 'other'], source: ['widget'] })).toMatchObject({
      choreId: CHORE,
    });
  });

  it('refuses anything else, rather than softening it to a plain link', () => {
    const hostile: Parameters<typeof readChoreLogTarget>[0][] = [
      {},
      { choreId: CHORE },
      { source: 'widget' },
      { choreId: '', source: 'widget' },
      { choreId: '../../settings', source: 'widget' },
      { choreId: 'a/b', source: 'widget' },
      { choreId: 'a b', source: 'widget' },
      { choreId: 'x'.repeat(200), source: 'widget' },
      { choreId: CHORE, source: 'app' },
      { choreId: CHORE, source: 'qr' },
      { choreId: CHORE, source: 'link' },
      { choreId: CHORE, source: '' },
    ];
    for (const params of hostile) {
      expect(readChoreLogTarget(params), JSON.stringify(params)).toEqual({ kind: 'invalid' });
    }
  });
});
