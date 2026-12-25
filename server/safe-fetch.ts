import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { Problem } from './http.js';

// Addresses inside private networks. The server must never open these for anyone.
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const)
  blocked.addSubnet(net, bits, 'ipv4');

// True for addresses on the open internet.
export function isPublicAddress(address: string) {
  if (isIP(address) === 4) return !blocked.check(address, 'ipv4');
  // Only normal internet IPv6 addresses start with 2 or 3. The two exceptions wrap IPv4 addresses.
  const lower = address.toLowerCase();
  return /^[23]/.test(lower) && !lower.startsWith('2002:') && !/^2001:0{0,4}:/.test(lower);
}

// Refuses anything but a normal https address on the open internet.
async function checkAddress(url: URL) {
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443'))
    throw new Problem('bad-file');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const found = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!found.length || found.some(({ address }) => !isPublicAddress(address)))
    throw new Problem('bad-file');
}

// Opens a web address, checking it again after every redirect.
export async function safeFetch(
  address: string,
  signal: AbortSignal,
  accept = 'image/webp,image/jpeg,image/png',
) {
  let url = new URL(address);
  for (let hop = 0; hop < 4; hop++) {
    await checkAddress(url);
    const response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { accept, 'user-agent': 'Mozilla/5.0' },
    });
    const next = response.headers.get('location');
    if (response.status < 300 || response.status >= 400 || !next)
      return Object.assign(response, { address: url.href });
    await response.body?.cancel();
    url = new URL(next, url);
  }
  throw new Problem('bad-file');
}
