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

describe('loadConfig and the hosted web build', () => {
  const WEB_APP_URL = 'https://app.homy.example.com';

  it('has no web app url unless the operator hosts one', () => {
    expect(loadConfig(validEnv).webAppUrl).toBeNull();
    expect(loadConfig({ ...validEnv, WEB_APP_URL: '' }).webAppUrl).toBeNull();
  });

  it('leaves the origins alone when no web build is hosted', () => {
    const config = loadConfig({ ...validEnv, PUBLIC_URL: 'https://homy.example.com' });

    expect(config.trustedOrigins).toEqual(['https://homy.example.com']);
  });

  it('strips a trailing slash so the /q/ link stays clean', () => {
    expect(loadConfig({ ...validEnv, WEB_APP_URL: `${WEB_APP_URL}/` }).webAppUrl).toBe(WEB_APP_URL);
  });

  it('trusts the web origin for CORS and for auth without it being repeated', () => {
    const config = loadConfig({
      ...validEnv,
      PUBLIC_URL: 'https://homy.example.com',
      WEB_APP_URL,
    });

    expect(config.trustedOrigins).toEqual(['https://homy.example.com', WEB_APP_URL]);
    expect(config.authTrustedOrigins).toEqual([
      'https://homy.example.com',
      WEB_APP_URL,
      APP_SCHEME_ORIGIN,
    ]);
  });

  it('trusts the origin only, never the path the web build is served under', () => {
    const config = loadConfig({ ...validEnv, WEB_APP_URL: `${WEB_APP_URL}/homy/` });

    expect(config.webAppUrl).toBe(`${WEB_APP_URL}/homy`);
    expect(config.trustedOrigins).toContain(WEB_APP_URL);
    expect(config.trustedOrigins).not.toContain(`${WEB_APP_URL}/homy`);
  });

  it('does not list the web origin twice when TRUSTED_ORIGINS already names it', () => {
    const config = loadConfig({ ...validEnv, TRUSTED_ORIGINS: WEB_APP_URL, WEB_APP_URL });

    expect(config.trustedOrigins.filter((origin) => origin === WEB_APP_URL)).toHaveLength(1);
  });

  it('keeps the operator origins in front of it', () => {
    const config = loadConfig({
      ...validEnv,
      PUBLIC_URL: 'https://homy.example.com',
      TRUSTED_ORIGINS: 'http://localhost:8081',
      WEB_APP_URL,
    });

    expect(config.trustedOrigins).toEqual([
      'https://homy.example.com',
      'http://localhost:8081',
      WEB_APP_URL,
    ]);
  });

  it.each([
    'not-a-url',
    'app.homy.example.com',
    'ftp://app.homy.example.com',
    'javascript:alert(1)',
    'homy://',
  ])('refuses %o at boot', (value) => {
    expect(() => loadConfig({ ...validEnv, WEB_APP_URL: value })).toThrow(/WEB_APP_URL/);
  });

  // better-auth reads its trusted origins as patterns, so a wildcard host here
  // would trust every subdomain to drive sign-up — the very thing
  // `TRUSTED_ORIGINS` is checked for.
  it.each(['https://*.homy.example.com', 'https://*'])('refuses the wildcard %o', (value) => {
    expect(() => loadConfig({ ...validEnv, WEB_APP_URL: value })).toThrow(/WEB_APP_URL/);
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

describe('loadConfig and Web Push (VAPID)', () => {
  // A real pair from `npx web-push generate-vapid-keys`, used for nothing else.
  const VAPID = {
    VAPID_PUBLIC_KEY:
      'BEUjdB5rqWE4nyvU9BR4qzzfGHd74puc5Bp8kouUSV66ueS30FLOXX7lLXIyPiCX2xqIPq1Iv5NHJh1gmcCRV7M',
    VAPID_PRIVATE_KEY: 'zQW2MGUPuNxyvP1m9BlkRNemXX4wA51J1w16qYyLxGU',
    VAPID_SUBJECT: 'mailto:ops@homy.example.com',
  };

  it('is off unless the operator configures it', () => {
    expect(loadConfig(validEnv).webPush).toBeNull();
    expect(
      loadConfig({ ...validEnv, VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_KEY: '', VAPID_SUBJECT: '' })
        .webPush,
    ).toBeNull();
  });

  it('carries the three values when all of them are set', () => {
    expect(loadConfig({ ...validEnv, ...VAPID }).webPush).toEqual({
      publicKey: VAPID.VAPID_PUBLIC_KEY,
      privateKey: VAPID.VAPID_PRIVATE_KEY,
      subject: VAPID.VAPID_SUBJECT,
    });
  });

  it('accepts an https subject', () => {
    const config = loadConfig({ ...validEnv, ...VAPID, VAPID_SUBJECT: 'https://homy.example.com' });

    expect(config.webPush?.subject).toBe('https://homy.example.com');
  });

  it.each(['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'] as const)(
    'refuses to boot with only part of the set: %s missing',
    (missing) => {
      const partial: Record<string, string> = { ...validEnv, ...VAPID };
      delete partial[missing];

      expect(() => loadConfig(partial)).toThrow(new RegExp(missing));
    },
  );

  it.each([
    ['too short', 'A'.repeat(86)],
    ['too long', 'A'.repeat(88)],
    // 87 characters of base64url, but the standard alphabet's `+` and `/`.
    ['not base64url', `${VAPID.VAPID_PUBLIC_KEY.slice(0, 85)}+/`],
    ['padded', `${VAPID.VAPID_PUBLIC_KEY}=`],
  ])('refuses a public key that is %s', (_label, value) => {
    expect(() => loadConfig({ ...validEnv, ...VAPID, VAPID_PUBLIC_KEY: value })).toThrow(
      /VAPID_PUBLIC_KEY/,
    );
  });

  it('refuses a public key that is not an uncompressed P-256 point', () => {
    // Right length, wrong first byte: 0x04 marks an uncompressed point.
    const value = `A${VAPID.VAPID_PUBLIC_KEY.slice(1)}`;

    expect(() => loadConfig({ ...validEnv, ...VAPID, VAPID_PUBLIC_KEY: value })).toThrow(
      /VAPID_PUBLIC_KEY/,
    );
  });

  it.each([
    ['too short', 'A'.repeat(42)],
    ['too long', 'A'.repeat(44)],
    ['not base64url', `${VAPID.VAPID_PRIVATE_KEY.slice(0, 41)}+/`],
  ])('refuses a private key that is %s', (_label, value) => {
    expect(() => loadConfig({ ...validEnv, ...VAPID, VAPID_PRIVATE_KEY: value })).toThrow(
      /VAPID_PRIVATE_KEY/,
    );
  });

  it('never repeats the private key in the boot error', () => {
    const value = `${VAPID.VAPID_PRIVATE_KEY}A`;

    expect(() => loadConfig({ ...validEnv, ...VAPID, VAPID_PRIVATE_KEY: value })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(value) }),
    );
  });

  // Apple's push service answers `BadJwtToken` to anything else, which would
  // look like a working setup that silently never reaches an iPhone.
  it.each([
    'ops@homy.example.com',
    'mailto:',
    'mailto:ops',
    'http://homy.example.com',
    'https://localhost',
    'https://localhost:3000/push',
    'not a url',
  ])('refuses the subject %o', (value) => {
    expect(() => loadConfig({ ...validEnv, ...VAPID, VAPID_SUBJECT: value })).toThrow(
      /VAPID_SUBJECT/,
    );
  });
});
