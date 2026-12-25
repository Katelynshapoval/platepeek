// What a Google Maps link says about a café. An ID leads to exactly one, a name to a search.
export type PlaceQuery = { cid: string } | { placeId: string } | { q: string; ll?: string };

// Only Google's own addresses are opened, so a link can never lead the server anywhere else.
const GOOGLE =
  /^((www|maps|consent)\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$|^maps\.app\.goo\.gl$|^goo\.gl$|^g\.co$|^share\.google$/;
const MAX_HOPS = 6;

function googleAddress(text: string) {
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  return url.protocol === 'https:' && !url.port && !url.username && GOOGLE.test(url.hostname)
    ? url
    : null;
}

// Reads the café out of a long link.
export function readMapsLink(url: URL): PlaceQuery | null {
  const { searchParams: query, pathname } = url;
  const cid = query.get('cid');
  if (cid && /^\d{5,20}$/.test(cid)) return { cid };
  // The second half of "0xd418…:0xeb78…" is the same ID, written in another way.
  const pair = /0x[\da-f]+:0x([\da-f]{1,16})(?![\da-f])/i.exec(`${query.get('ftid')} ${pathname}`);
  if (pair) return { cid: BigInt(`0x${pair[1]}`).toString() };

  const words = query.get('q') ?? query.get('query') ?? '';
  const placeId = query.get('query_place_id') ?? /^place_id:(.+)/.exec(words)?.[1];
  if (placeId && /^[\w-]{10,200}$/.test(placeId)) return { placeId };

  const part = /\/maps\/(?:place|search)\/([^/@]+)/.exec(pathname)?.[1];
  let name = words;
  try {
    if (part) name = decodeURIComponent(part.replace(/\+/g, ' '));
  } catch {
    return null;
  }
  // Bare numbers are a spot on the map, not a café.
  if (!/\p{L}{2}/u.test(name)) return null;
  const spot = /@(-?\d+\.\d+,-?\d+\.\d+)/.exec(pathname)?.[1];
  return { q: name.slice(0, 200), ...(spot && { ll: `@${spot},17z` }) };
}

// Finds the café behind a link. Short links from the Share button first lead to the long one.
export async function openMapsLink(text: string, signal: AbortSignal) {
  // The Maps app can put the name of the café in front of the link.
  const link = /https?:\/\/\S+/i.exec(text)?.[0] ?? `https://${text.trim()}`;
  let url = googleAddress(link.replace(/^http:/i, 'https:'));
  for (let hop = 0; url && hop < MAX_HOPS; hop++) {
    // The page about cookies carries the real address inside.
    const inside = url.hostname.startsWith('consent.') && url.searchParams.get('continue');
    if (inside) {
      url = googleAddress(inside);
      continue;
    }
    const found = readMapsLink(url);
    if (found) return found;
    const response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { 'user-agent': 'Mozilla/5.0' },
    });
    await response.body?.cancel();
    const next = response.headers.get('location');
    url = next && URL.canParse(next, url) ? googleAddress(new URL(next, url).href) : null;
  }
  return null;
}
