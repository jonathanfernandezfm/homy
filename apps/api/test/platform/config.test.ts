import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/platform/config.js';

const validEnv = {
  DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
  BETTER_AUTH_SECRET: 'a-secret-long-enough-for-hmac',
};

describe('loadConfig', () => {
  it('fills in the development defaults around the required secrets', () => {
    const config = loadConfig(validEnv);

    expect(config.databaseUrl).toBe(validEnv.DATABASE_URL);
    expect(config.publicUrl).toBe('http://localhost:3000');
    expect(config.port).toBe(3000);
    expect(config.nodeEnv).toBe('development');
    expect(config.expoAccessToken).toBeNull();
  });

  it('parses the port as a number', () => {
    expect(loadConfig({ ...validEnv, PORT: '8080' }).port).toBe(8080);
  });

  it('splits trusted origins on commas and always trusts the public url', () => {
    const config = loadConfig({
      ...validEnv,
      PUBLIC_URL: 'https://homy.example.com',
      TRUSTED_ORIGINS: 'http://localhost:8081, homy://',
    });

    expect(config.trustedOrigins).toEqual([
      'https://homy.example.com',
      'http://localhost:8081',
      'homy://',
    ]);
  });

  it('strips a trailing slash from the public url so QR payloads stay clean', () => {
    expect(loadConfig({ ...validEnv, PUBLIC_URL: 'https://homy.example.com/' }).publicUrl).toBe(
      'https://homy.example.com',
    );
  });

  it('treats a blank variable as unset, the way a .env file spells it', () => {
    const config = loadConfig({ ...validEnv, EXPO_ACCESS_TOKEN: '', PORT: '' });

    expect(config.expoAccessToken).toBeNull();
    expect(config.port).toBe(3000);
  });

  it('rejects a missing database url', () => {
    expect(() => loadConfig({ BETTER_AUTH_SECRET: validEnv.BETTER_AUTH_SECRET })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rejects a secret that is too short to be worth having', () => {
    expect(() => loadConfig({ ...validEnv, BETTER_AUTH_SECRET: 'short' })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
  });
});
