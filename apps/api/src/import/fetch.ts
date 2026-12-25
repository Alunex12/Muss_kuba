import { lookup as dnsLookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { ImportError } from './errors.ts';

/**
 * Opens links that strangers send us, so it must never reach our own network.
 * Every address is checked at the moment of connecting, which also covers redirects
 * and names that resolve differently the second time.
 */
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24],
  ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');

export function isPublic(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) return !blocked.check(address, 'ipv4');
  // Only global unicast (2000::/3), without the ranges that wrap an IPv4 address (6to4, Teredo).
  if (kind === 6) return /^[23]/.test(address) && !/^2002:/i.test(address) && !/^2001:0{0,4}:/i.test(address);
  return false;
}

const safeLookup: LookupFunction = (host, options, done) => {
  dnsLookup(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, '', 4);
    const bad = found.length === 0 || found.some((a) => !isPublic(a.address));
    if (bad) return done(Object.assign(new Error('Address not allowed'), { code: 'EBLOCKED' }), '', 4);
    return options.all ? done(null, found) : done(null, found[0]!.address, found[0]!.family);
  });
};

export interface Page { url: string; status: number; type: string; body: string }
export type Fetcher = (url: string) => Promise<Page>;

const MAX_BYTES = 3 * 1024 * 1024;

const once = (url: URL): Promise<Page & { location?: string }> => new Promise((resolve, reject) => {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!/^https?:$/.test(url.protocol) || (url.port && !['80', '443'].includes(url.port)) || (isIP(host) && !isPublic(host))) {
    reject(new Error('Address not allowed'));
    return;
  }
  const req = (url.protocol === 'https:' ? https : http).get(url, {
    lookup: safeLookup, signal: AbortSignal.timeout(12_000),
    headers: { 'user-agent': 'MussKuba/1.0 (recipe import)', accept: 'text/html,application/json;q=0.9', 'accept-language': 'en,fr;q=0.8', 'accept-encoding': 'identity' },
  }, (res) => {
    const chunks: Buffer[] = [];
    let size = 0;
    res.on('data', (c: Buffer) => {
      size += c.length;
      if (size > MAX_BYTES) { req.destroy(new Error('Page too large')); return; }
      chunks.push(c);
    });
    res.on('error', reject);
    res.on('end', () => resolve({
      url: url.href, status: res.statusCode ?? 0, type: res.headers['content-type'] ?? '', body: Buffer.concat(chunks).toString('utf8'),
      ...(res.headers.location ? { location: res.headers.location } : {}),
    }));
  });
  req.on('error', reject);
});

export const fetchPublic: Fetcher = async (start) => {
  try {
    let url = new URL(start);
    for (let hop = 0; hop < 5; hop += 1) {
      const page = await once(url);
      if (page.status < 300 || page.status >= 400 || !page.location) return page;
      url = new URL(page.location, url);
    }
  } catch { /* one message for every failure, so it can't be used to probe networks */ }
  throw new ImportError('need_more', 'That link couldn’t be opened. Paste the recipe’s text, or add a screenshot.');
};
