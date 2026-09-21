import { describe, expect, it } from 'vitest';
import {
  offersManualEntry,
  type ScannerState,
  scannerState,
} from '../src/features/scan/camera-support';
import { readScan, readScanTarget } from '../src/features/scan/scan-input';

const TOKEN = 'a1B2c3D4e5F6g7H8';

describe('readScan', () => {
  it('reads a sticker URL, a deep link and a bare code — whatever the QR held', () => {
    expect(readScan(`https://casa.example.org/q/${TOKEN}`, 'camera')).toEqual({
      kind: 'token',
      token: TOKEN,
      source: 'qr',
    });
    expect(readScan(`homy://q/${TOKEN}`, 'camera')?.kind).toBe('token');
    expect(readScan(TOKEN, 'camera')).toEqual({ kind: 'token', token: TOKEN, source: 'qr' });
  });

  it('attributes the camera to the camera and typing to a link', () => {
    // The camera is the only origin that can prove a QR code was read.
    expect(readScan(`https://casa.example.org/q/${TOKEN}`, 'camera')).toMatchObject({
      source: 'qr',
    });
    expect(readScan(`https://casa.example.org/q/${TOKEN}`, 'manual')).toMatchObject({
      source: 'link',
    });
    expect(readScan(TOKEN, 'manual')).toMatchObject({ source: 'link' });
  });

  it('refuses anything that is not a token, rather than guessing', () => {
    expect(readScan('', 'manual').kind).toBe('invalid');
    expect(readScan('   ', 'manual').kind).toBe('invalid');
    expect(readScan('https://casa.example.org/', 'camera').kind).toBe('invalid');
    expect(readScan('too-short', 'manual').kind).toBe('invalid');
    // A supermarket bar code on the flour bag behind the sticker.
    expect(readScan('5901234123457', 'camera').kind).toBe('invalid');
    expect(readScan(`homy://q/${TOKEN}/../../settings`, 'camera').kind).toBe('invalid');
  });

  it('is total: a value that is not even a string is simply not a token', () => {
    expect(readScan(null, 'camera').kind).toBe('invalid');
    expect(readScan(undefined, 'manual').kind).toBe('invalid');
    expect(readScan({ token: TOKEN }, 'camera').kind).toBe('invalid');
  });

  it('forgives the whitespace a paste brings with it', () => {
    expect(readScan(`  ${TOKEN}  `, 'manual')).toMatchObject({ token: TOKEN });
  });
});

describe('readScanTarget', () => {
  it('reads the token and the attribution the app wrote', () => {
    expect(readScanTarget({ token: TOKEN, source: 'qr' })).toEqual({
      kind: 'token',
      token: TOKEN,
      source: 'qr',
    });
    expect(readScanTarget({ token: TOKEN, source: 'widget' })).toMatchObject({ source: 'widget' });
  });

  it('falls back to a plain link for a source nobody issued', () => {
    // On web this is a URL somebody can type, so `app` cannot be claimed here.
    expect(readScanTarget({ token: TOKEN, source: 'app' })).toMatchObject({ source: 'link' });
    expect(readScanTarget({ token: TOKEN, source: '../../etc' })).toMatchObject({ source: 'link' });
    expect(readScanTarget({ token: TOKEN })).toMatchObject({ source: 'link' });
  });

  it('refuses a token the domain does not recognise', () => {
    expect(readScanTarget({ token: 'nope' }).kind).toBe('invalid');
    expect(readScanTarget({}).kind).toBe('invalid');
  });

  it('takes the first of a repeated query parameter, as the router hands it over', () => {
    expect(readScanTarget({ token: [TOKEN, 'other'], source: ['widget', 'qr'] })).toEqual({
      kind: 'token',
      token: TOKEN,
      source: 'widget',
    });
  });
});

describe('scannerState', () => {
  it('is unsupported wherever there is no camera module at all', () => {
    expect(scannerState({ capable: false, permission: null })).toBe('unsupported');
    // Capability wins: a browser cannot be "granted" a camera it does not have.
    expect(scannerState({ capable: false, permission: { granted: true, canAskAgain: true } })).toBe(
      'unsupported',
    );
  });

  it('waits while the permission is being read', () => {
    expect(scannerState({ capable: true, permission: null })).toBe('checking');
  });

  it('tells a refusal that can be asked again from one that cannot', () => {
    expect(scannerState({ capable: true, permission: { granted: false, canAskAgain: true } })).toBe(
      'askable',
    );
    expect(
      scannerState({ capable: true, permission: { granted: false, canAskAgain: false } }),
    ).toBe('blocked');
  });

  it('is ready once the camera is allowed', () => {
    expect(scannerState({ capable: true, permission: { granted: true, canAskAgain: false } })).toBe(
      'ready',
    );
  });
});

describe('offersManualEntry', () => {
  it('offers typing in every state except a working camera', () => {
    const states: readonly ScannerState[] = ['unsupported', 'checking', 'askable', 'blocked'];
    for (const state of states) expect(offersManualEntry(state)).toBe(true);
    expect(offersManualEntry('ready')).toBe(false);
  });
});
