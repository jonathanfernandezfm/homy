import { describe, expect, it } from 'vitest';
import type { ScanReading } from '../src/features/scan/scan-input';
import { shouldStartTokenLog } from '../src/features/scan/start-token-log';

const TOKEN: ScanReading = { kind: 'token', token: 'a1B2c3D4e5F6g7H8', source: 'qr' };
const INVALID: ScanReading = { kind: 'invalid' };

describe('shouldStartTokenLog', () => {
  it('logs the sticker once the gate says this person belongs here', () => {
    expect(shouldStartTokenLog({ ready: true, reading: TOKEN, alreadyStarted: false })).toBe(true);
  });

  it('waits for the gate rather than logging on behalf of a maybe-signed-out reader', () => {
    expect(shouldStartTokenLog({ ready: false, reading: TOKEN, alreadyStarted: false })).toBe(
      false,
    );
  });

  it('never logs a second time within one visit', () => {
    // The effect around this re-runs whenever the gate flips or a hook identity
    // changes, and neither of those is somebody asking for another log.
    expect(shouldStartTokenLog({ ready: true, reading: TOKEN, alreadyStarted: true })).toBe(false);
  });

  it('explains an unreadable code instead of sending it', () => {
    expect(shouldStartTokenLog({ ready: true, reading: INVALID, alreadyStarted: false })).toBe(
      false,
    );
  });

  it('stays false while the gate is undecided, whatever else is true', () => {
    expect(shouldStartTokenLog({ ready: false, reading: INVALID, alreadyStarted: true })).toBe(
      false,
    );
  });
});
