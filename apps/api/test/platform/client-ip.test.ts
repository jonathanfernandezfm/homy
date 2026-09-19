import { describe, expect, it } from 'vitest';
import {
  CLIENT_IP_HEADER,
  rateLimitKeyForIp,
  resolveClientIp,
} from '../../src/platform/client-ip.js';

function headers(entries: Record<string, string> = {}): Headers {
  return new Headers(entries);
}

describe('resolveClientIp with TRUST_PROXY off', () => {
  it('uses the socket address and ignores any forwarding header', () => {
    const ip = resolveClientIp({
      headers: headers({
        'x-forwarded-for': '203.0.113.7',
        'x-real-ip': '203.0.113.8',
        forwarded: 'for=203.0.113.9',
      }),
      remoteAddress: '198.51.100.4',
      trustProxy: false,
    });

    expect(ip).toBe('198.51.100.4');
  });

  it('gives every rotating forwarded address the same key', () => {
    const resolve = (forwarded: string) =>
      resolveClientIp({
        headers: headers({ 'x-forwarded-for': forwarded }),
        remoteAddress: '198.51.100.4',
        trustProxy: false,
      });

    expect([resolve('203.0.113.1'), resolve('203.0.113.2'), resolve('203.0.113.3')]).toEqual([
      '198.51.100.4',
      '198.51.100.4',
      '198.51.100.4',
    ]);
  });

  it('never trusts the header the server itself uses to pass the address on', () => {
    const ip = resolveClientIp({
      headers: headers({ [CLIENT_IP_HEADER]: '203.0.113.7' }),
      remoteAddress: '198.51.100.4',
      trustProxy: false,
    });

    expect(ip).toBe('198.51.100.4');
  });

  it('reports no address at all when there is no socket to ask', () => {
    expect(
      resolveClientIp({ headers: headers(), remoteAddress: null, trustProxy: false }),
    ).toBeNull();
  });
});

describe('resolveClientIp with TRUST_PROXY on', () => {
  it('takes the address the single proxy in front appended', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '203.0.113.7' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('203.0.113.7');
  });

  it('reads a multi-valued chain from the right, where the spoofed part cannot reach', () => {
    const ip = resolveClientIp({
      // A client that sent `X-Forwarded-For: 1.1.1.1` gets its value kept on the
      // left; the proxy appends the address it actually saw on the right.
      headers: headers({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('203.0.113.7');
  });

  it('tolerates the spacing real proxies produce', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '1.1.1.1,  203.0.113.7 , ' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('203.0.113.7');
  });

  it('falls back to the socket when the chain is missing or nonsense', () => {
    const fallback = (entries: Record<string, string>) =>
      resolveClientIp({ headers: headers(entries), remoteAddress: '10.0.0.2', trustProxy: true });

    expect(fallback({})).toBe('10.0.0.2');
    expect(fallback({ 'x-forwarded-for': 'not-an-ip' })).toBe('10.0.0.2');
    expect(fallback({ 'x-forwarded-for': '' })).toBe('10.0.0.2');
  });

  // Azure Application Gateway and IIS ARR append `ip:port` rather than a bare
  // address. Reading past an entry the proxy actually wrote — for any reason —
  // hands the chain back to the client, who owns everything to its left.
  it('strips the port the proxy appended instead of reading further left', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '6.6.6.6, 10.0.0.5:4431' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('10.0.0.5');
  });

  it('unwraps a bracketed IPv6 address with its port', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '6.6.6.6, [2001:db8::1]:443' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('2001:db8::1');
  });

  it('unwraps a bracketed IPv6 address without a port', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '6.6.6.6, [2001:db8::1]' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('2001:db8::1');
  });

  it('falls back to the socket rather than to an entry the client controls', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '6.6.6.6, garbage' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('10.0.0.2');
  });

  it('reads a bare IPv6 address without mistaking it for a host and port', () => {
    const ip = resolveClientIp({
      headers: headers({ 'x-forwarded-for': '6.6.6.6, 2001:db8::1' }),
      remoteAddress: '10.0.0.2',
      trustProxy: true,
    });

    expect(ip).toBe('2001:db8::1');
  });
});

/**
 * One household behind one ISP-issued IPv6 prefix has to count as one client:
 * every device there can pick a fresh address inside a /64 at will, so keying on
 * the full address would hand an attacker an unlimited supply of buckets.
 * better-auth normalizes its own rate-limit keys to /64 for the same reason.
 */
describe('rateLimitKeyForIp', () => {
  it('keys every address inside one IPv6 /64 the same way', () => {
    expect(rateLimitKeyForIp('2001:db8:1:2:3:4:5:6')).toBe(
      rateLimitKeyForIp('2001:db8:1:2:ffff:ffff:ffff:ffff'),
    );
  });

  it('keeps neighbouring IPv6 /64 prefixes apart', () => {
    expect(rateLimitKeyForIp('2001:db8:1:2::1')).not.toBe(rateLimitKeyForIp('2001:db8:1:3::1'));
  });

  it('masks the host half to zero', () => {
    expect(rateLimitKeyForIp('2001:db8::1')).toBe('2001:0db8:0000:0000:0000:0000:0000:0000');
  });

  it('leaves an IPv4 address exactly as it is', () => {
    expect(rateLimitKeyForIp('203.0.113.7')).toBe('203.0.113.7');
  });

  it('gives a value that is not an address at all its own bucket', () => {
    expect(rateLimitKeyForIp('unknown-ip')).toBe('unknown-ip');
  });
});

describe('resolveClientIp normalization', () => {
  it('unwraps an IPv4-mapped IPv6 socket address', () => {
    expect(
      resolveClientIp({
        headers: headers(),
        remoteAddress: '::ffff:198.51.100.4',
        trustProxy: false,
      }),
    ).toBe('198.51.100.4');
  });

  it('lowercases IPv6 and drops the zone index so one client has one key', () => {
    expect(
      resolveClientIp({
        headers: headers(),
        remoteAddress: '2001:DB8::1%eth0',
        trustProxy: false,
      }),
    ).toBe('2001:db8::1');
  });

  it('refuses an address that is not an IP address', () => {
    expect(
      resolveClientIp({ headers: headers(), remoteAddress: 'localhost', trustProxy: false }),
    ).toBeNull();
  });
});
