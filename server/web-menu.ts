import type { FoundPhoto } from '../shared/types.js';
import { Problem, readLimited } from './http.js';
import { imageType, type ImageType } from './images.js';
import { safeFetch } from './safe-fetch.js';
import { sign } from './sign.js';

const MAX_BYTES = 8_000_000;
// Enough for a very long menu, and still cheap to read.
const MAX_TEXT = 60_000;
const MAX_PICTURES = 150;
// Less text than this is an empty shell that only fills itself in a real browser.
const MIN_TEXT = 200;

// A menu found at a web address, in one of the three forms the AI can read.
export type WebMenu =
  | { form: 'picture'; bytes: Buffer; type: ImageType }
  | { form: 'pdf'; bytes: Buffer }
  | { form: 'text'; text: string; photos: FoundPhoto[] };

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  euro: '€',
  pound: '£',
};

// Turns codes such as "&eacute;" back into letters, as far as menus need it.
export function decodeEntities(text: string) {
  return text
    .replace(
      /&([a-z])(acute|grave|circ|uml|tilde|cedil);/gi,
      (_all, letter: string, mark: string) => {
        const marks = {
          acute: '\u0301',
          grave: '\u0300',
          circ: '\u0302',
          uml: '\u0308',
          tilde: '\u0303',
          cedil: '\u0327',
        };
        return (letter + marks[mark.toLowerCase() as keyof typeof marks]).normalize('NFC');
      },
    )
    .replace(/&#(x?)([0-9a-f]+);/gi, (all, hex: string, code: string) => {
      const point = parseInt(code, hex ? 16 : 10);
      return point > 0 && point < 0x110000 ? String.fromCodePoint(point) : all;
    })
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all);
}

const attribute = (tag: string, name: string) => {
  const found = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, 'i').exec(tag);
  return decodeEntities(found?.[2] ?? found?.[3] ?? '').trim();
};

const absolute = (address: string, page: string) =>
  address && URL.canParse(address, page) ? new URL(address, page) : null;

// Keeps the words of a page and a number for each picture.
export function pageToText(html: string, page: string) {
  const photos: FoundPhoto[] = [];
  const text = decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|svg|noscript|template|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<img\b[^>]*>/gi, (tag) => {
        // Many sites load pictures late and keep the real address somewhere else.
        const address = ['data-src', 'data-lazy-src', 'data-original', 'src']
          .map((name) => attribute(tag, name))
          .find((value) => value && !value.startsWith('data:'));
        const url = absolute(address ?? '', page);
        if (!url || url.protocol !== 'https:' || url.href.length > 1900) return ' ';
        if (/\.(svg|gif)$|logo|icon|sprite/i.test(url.pathname) || photos.length >= MAX_PICTURES)
          return ' ';
        photos.push({ url: url.href, thumb: url.href, sig: sign(url.href, url.href) });
        return ` [img ${photos.length}: ${attribute(tag, 'alt').slice(0, 80)}] `;
      })
      .replace(
        /<\/?(p|div|li|ul|ol|tr|table|h[1-6]|br|section|article|dt|dd|header|footer)\b[^>]*>/gi,
        '\n',
      )
      // Code inside a tag can contain ">" between its quotes.
      .replace(/<\/?[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi, ' ')
      .replace(/<[^>]*>/g, ' '),
  )
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n[\s]*/g, '\n')
    .trim();
  return { text: text.slice(0, MAX_TEXT), photos };
}

const PRICE = /\d+[.,]\d{2}|[€£$]\s?\d|\d\s?[€£$]/g;
const MENU_WORD = /\b(carta|cartas|men[uú]s?|menus?|speisekarte|comida|food|platos|dishes)\b/i;

// Finds the link that most likely leads to the menu, for example on a front page.
export function menuLink(html: string, page: string) {
  let best: { href: string; points: number } | null = null;
  for (const [, tag, inside] of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const url = absolute(attribute(` ${tag}`, 'href'), page);
    if (!url || url.protocol !== 'https:' || url.href.split('#')[0] === page.split('#')[0])
      continue;
    const words = decodeEntities(inside!.replace(/<[^>]*>/g, ' '));
    const isPdf = /\.pdf$/i.test(url.pathname);
    const points =
      (MENU_WORD.test(words) ? 2 : 0) +
      (MENU_WORD.test(url.pathname.replace(/[-_/]/g, ' ')) ? 2 : 0) +
      (isPdf ? 1 : 0);
    if (points >= 2 && points > (best?.points ?? 0)) best = { href: url.href, points };
  }
  return best?.href ?? null;
}

// Opens a web address and finds the menu there, going one link deeper if needed.
export async function openWebMenu(
  address: string,
  signal: AbortSignal,
  deeper = true,
): Promise<WebMenu> {
  const response = await safeFetch(address, signal, 'text/html,application/pdf,image/*;q=0.8');
  if (!response.ok) throw new Problem('no-menu');
  const bytes = await readLimited(response, MAX_BYTES);
  const type = imageType(bytes);
  if (type) return { form: 'picture', bytes, type };
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return { form: 'pdf', bytes };

  const charset = /charset=([\w-]+)/i.exec(response.headers.get('content-type') ?? '')?.[1];
  let html: string;
  try {
    html = new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    html = bytes.toString('utf8');
  }
  const { text, photos } = pageToText(html, response.address);
  // A page without prices is probably not the menu itself.
  if (deeper && (text.match(PRICE)?.length ?? 0) < 4) {
    const link = menuLink(html, response.address);
    if (link) {
      const found = await openWebMenu(link, signal, false).catch(() => null);
      if (found) return found;
    }
  }
  if (text.length < MIN_TEXT) throw new Problem('no-menu');
  return { form: 'text', text, photos };
}
