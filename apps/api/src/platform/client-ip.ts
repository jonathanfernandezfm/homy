import { isIP } from 'node:net';

/**
 * The header this server uses to hand the resolved client address to
 * better-auth. It is stripped from every incoming request before it is set, so
 * a client can never write it itself.
 */
export const CLIENT_IP_HEADER = 'x-hofy-client-ip';

const FORWARDED_FOR_HEADER = 'x-forwarded-for';
const IPV4_MAPPED_PREFIX = '::ffff:';
/** How much of an IPv6 address identifies the subscriber rather than a device. */
const IPV6_NETWORK_GROUPS = 4;
const IPV6_GROUPS = 8;

export interface ClientIpOptions {
  readonly headers: Headers;
  /** The peer address of the TCP connection; `null` when there is no socket. */
  readonly remoteAddress: string | null;
  /** `TRUST_PROXY`: whether exactly one reverse proxy sits in front of us. */
  readonly trustProxy: boolean;
}

/** One address per client, whichever notation it arrived in; `null` if invalid. */
function normalize(value: string | null | undefined): string | null {
  if (value === undefined || value === null) return null;
  // A link-local IPv6 peer arrives as `fe80::1%eth0`; the zone is per-host.
  const address = value.trim().split('%')[0] ?? '';
  const unwrapped =
    address.toLowerCase().startsWith(IPV4_MAPPED_PREFIX) &&
    isIP(address.slice(IPV4_MAPPED_PREFIX.length)) === 4
      ? address.slice(IPV4_MAPPED_PREFIX.length)
      : address;

  return isIP(unwrapped) === 0 ? null : unwrapped.toLowerCase();
}

/**
 * Drops the port some proxies append. Azure Application Gateway and IIS ARR
 * write `1.2.3.4:5678` or `[2001:db8::1]:443` rather than a bare address, and a
 * resolver that simply gave up on those would fall back to the entry to their
 * left — which is whatever the client sent.
 */
function withoutPort(entry: string): string {
  if (entry.startsWith('[')) {
    const close = entry.indexOf(']');
    return close === -1 ? entry : entry.slice(1, close);
  }

  // One colon is `host:port`; more than one is a bare IPv6 address.
  const colon = entry.indexOf(':');
  const isHostAndPort = colon !== -1 && entry.indexOf(':', colon + 1) === -1;
  return isHostAndPort ? entry.slice(0, colon) : entry;
}

/**
 * The entry the proxy in front appended, exactly as it wrote it. Only trailing
 * whitespace and empty segments — the debris of a trailing comma — are skipped:
 * an appending proxy always writes its entry last, so anything further left
 * belongs to the client and must never become the answer.
 */
function appendedByProxy(chain: string): string | null {
  const entries = chain.split(',');
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index]?.trim() ?? '';
    if (entry !== '') return entry;
  }
  return null;
}

/**
 * The address every rate limiter in this API keys on — better-auth's included,
 * which is why it is resolved once per request and passed on explicitly.
 *
 * `X-Forwarded-For` is written by whoever speaks to us, so with `TRUST_PROXY`
 * off it is ignored completely and the socket peer is the only truth. With it
 * on, exactly one appending reverse proxy is assumed and only the **rightmost**
 * entry is read: a proxy appends the address it actually saw, so everything a
 * client can forge stays to the left of it. When that entry cannot be parsed
 * even after its port is stripped, the socket peer is used — never an entry
 * further left (spec §7).
 */
export function resolveClientIp({
  headers,
  remoteAddress,
  trustProxy,
}: ClientIpOptions): string | null {
  const socketIp = normalize(remoteAddress);
  if (!trustProxy) return socketIp;

  const appended = appendedByProxy(headers.get(FORWARDED_FOR_HEADER) ?? '');
  if (appended === null) return socketIp;

  return normalize(withoutPort(appended)) ?? socketIp;
}

/** The eight four-digit groups of an IPv6 address, or `null` if it is not one. */
function expandIPv6(address: string): string[] | null {
  if (isIP(address) !== 6) return null;

  const [head = '', tail] = address.split('::');
  const headGroups = head === '' ? [] : head.split(':');
  const tailGroups = tail === undefined || tail === '' ? [] : tail.split(':');
  const filler = Array.from(
    { length: IPV6_GROUPS - headGroups.length - tailGroups.length },
    () => '0',
  );
  const groups = tail === undefined ? headGroups : [...headGroups, ...filler, ...tailGroups];

  return groups.map((group) => group.padStart(4, '0'));
}

/**
 * The key a rate limiter counts an address against. An IPv4 address is one
 * client, but a single IPv6 subscriber is handed a whole /64 and every device
 * behind it can pick a fresh address inside that prefix per connection — so
 * counting full IPv6 addresses would hand a guesser an unlimited supply of
 * buckets. The host half is masked away, which is what better-auth does to its
 * own rate-limit keys, so both limiters count the same client the same way.
 */
export function rateLimitKeyForIp(ip: string): string {
  const groups = expandIPv6(ip);
  if (groups === null) return ip;

  return groups
    .map((group, index) => (index < IPV6_NETWORK_GROUPS ? group : '0000'))
    .join(':')
    .toLowerCase();
}
