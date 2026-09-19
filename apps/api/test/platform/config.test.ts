import { describe, expect, it } from 'vitest';
import { APP_SCHEME_ORIGIN, loadConfig } from '../../src/platform/config.js';

const validEnv = {
  DATABASE_URL: 'postgres://homy:homy@localhost:5432/homy',
  BETTER_AUTH_SECRET: 'jJ2v8sQ1pL6mZ0rT4yB7nX3wC5dF9gH1',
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
});

describe('loadConfig and the auth secret', () => {
  it('rejects a secret shorter than 32 characters', () => {
    expect(() =>
      loadConfig({ ...validEnv, BETTER_AUTH_SECRET: 'a-secret-long-enough-for-hmac' }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it('accepts a secret of exactly 32 characters', () => {
    const secret = 'a'.repeat(32);

    expect(loadConfig({ ...validEnv, BETTER_AUTH_SECRET: secret }).authSecret).toBe(secret);
  });

  it('refuses to boot production with the placeholder secret from .env.example', () => {
    expect(() =>
      loadConfig({
        ...validEnv,
        BETTER_AUTH_SECRET: 'change-me-to-a-long-random-secret-value',
        NODE_ENV: 'production',
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it.each(['CHANGE-ME-to-a-long-random-secret-value', 'your-secret-goes-right-here-okay!!'])(
    'refuses the production placeholder %o whatever its spelling',
    (secret) => {
      expect(() =>
        loadConfig({ ...validEnv, BETTER_AUTH_SECRET: secret, NODE_ENV: 'production' }),
      ).toThrow(/BETTER_AUTH_SECRET/);
    },
  );

  it('still lets a developer run with the placeholder outside production', () => {
    const secret = 'change-me-to-a-long-random-secret-value';

    expect(loadConfig({ ...validEnv, BETTER_AUTH_SECRET: secret }).authSecret).toBe(secret);
  });
});

describe('loadConfig and the mobile app scheme', () => {
  it('trusts the app scheme for auth without the operator listing it', () => {
    expect(loadConfig(validEnv).authTrustedOrigins).toContain(APP_SCHEME_ORIGIN);
  });

  it('keeps the app scheme out of the browser CORS list', () => {
    // A native client sends no `Origin` of its own, so widening CORS with a
    // custom scheme would buy nothing and loosen a browser-only guard.
    expect(loadConfig(validEnv).trustedOrigins).not.toContain(APP_SCHEME_ORIGIN);
  });

  it('does not list the app scheme twice when TRUSTED_ORIGINS already names it', () => {
    const config = loadConfig({ ...validEnv, TRUSTED_ORIGINS: 'homy://' });

    expect(config.authTrustedOrigins.filter((origin) => origin === APP_SCHEME_ORIGIN)).toHaveLength(
      1,
    );
  });

  it('keeps every operator origin alongside it', () => {
    const config = loadConfig({
      ...validEnv,
      PUBLIC_URL: 'https://homy.example.com',
      TRUSTED_ORIGINS: 'http://localhost:8081',
    });

    expect(config.authTrustedOrigins).toEqual([
      'https://homy.example.com',
      'http://localhost:8081',
      APP_SCHEME_ORIGIN,
    ]);
  });
});

describe('loadConfig and trusted origins', () => {
  it.each(['*', 'https://homy.example.com,*', 'https://*.example.com'])(
    'rejects the wildcard entry in %o in development',
    (origins) => {
      expect(() => loadConfig({ ...validEnv, TRUSTED_ORIGINS: origins })).toThrow(
        /TRUSTED_ORIGINS/,
      );
    },
  );

  it('rejects a wildcard in production too', () => {
    expect(() => loadConfig({ ...validEnv, TRUSTED_ORIGINS: '*', NODE_ENV: 'production' })).toThrow(
      /TRUSTED_ORIGINS/,
    );
  });
});

describe('loadConfig and TRUST_PROXY', () => {
  it('does not trust forwarding headers unless it is told to', () => {
    expect(loadConfig(validEnv).trustProxy).toBe(false);
    expect(loadConfig({ ...validEnv, TRUST_PROXY: '' }).trustProxy).toBe(false);
    expect(loadConfig({ ...validEnv, TRUST_PROXY: 'false' }).trustProxy).toBe(false);
  });

  it('trusts the proxy in front when asked, whatever the casing', () => {
    expect(loadConfig({ ...validEnv, TRUST_PROXY: 'true' }).trustProxy).toBe(true);
    expect(loadConfig({ ...validEnv, TRUST_PROXY: 'TRUE' }).trustProxy).toBe(true);
  });

  it('refuses a value it cannot read as a yes or a no', () => {
    expect(() => loadConfig({ ...validEnv, TRUST_PROXY: 'maybe' })).toThrow(/TRUST_PROXY/);
  });
});
