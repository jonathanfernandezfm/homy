import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { QUICK_LOG_WIDGET_NAME } from '../src/features/homescreen/widget-name';

/**
 * `app.config.ts` declares the Android widget to the config plugin by name, and
 * the running app addresses the very same widget by that name when it asks for
 * a redraw. They have to agree, and they cannot share a constant: Expo loads the
 * config file on its own, with no resolver for the app's own source (importing
 * one there fails with `Cannot find module`).
 *
 * So the string is written out in both places, and this holds them together.
 * The failure it prevents is silent — the widget renders once when Android adds
 * it and then never updates again — and it would only ever be found on a device.
 */
describe('the widget declared in app.config.ts', () => {
  it('is the one the app asks to redraw', () => {
    const config = readFileSync(join(__dirname, '..', 'app.config.ts'), 'utf8');
    expect(config).toContain(`name: '${QUICK_LOG_WIDGET_NAME}'`);
  });
});
