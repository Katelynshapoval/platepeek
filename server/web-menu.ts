import type { FoundPhoto } from '../shared/types.js';
import { Problem, readLimited } from './http.js';
import { imageType, type ImageType } from './images.js';
import { safeFetch } from './safe-fetch.js';
import { sign } from './sign.js';

const MAX_BYTES = 8_000_000;
// Enough for a very long menu, and still cheap to read.
const MAX_TEXT = 60_000;
const MAX_ALL_TEXT = 100_000;
const MAX_PICTURES = 400;
// Many menus have a page of their own for starters, pizzas and so on.
const MAX_PARTS = 30;
const AT_ONCE = 6;
// Less text than this is an empty shell that only fills itself in a real browser.
const MIN_TEXT = 200;

// A menu found at a web address, in one of the three forms the AI can read.
export type WebMenu =
  | { form: 'picture'; bytes: Buffer; type: ImageType }
  | { form: 'pdf'; bytes: Buffer }
  | { form: 'text'; texts: string[]; photos: FoundPhoto[] };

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

// The first address in a list of sizes, such as "a.jpg 300w, b.jpg 900w".
const firstOf = (list: string) => /^\S+/.exec(list)?.[0].replace(/,$/, '') ?? '';

// Keeps the words of a page and a number for each picture. Pages of one menu share their pictures.
export function pageToText(html: string, page: string, photos: FoundPhoto[] = []) {
  const text = decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|svg|noscript|template|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<img\b[^>]*>/gi, (tag) => {
        // Many sites load pictures late and keep the real address somewhere else.
        const address = [
          ...['data-src', 'data-lazy-src', 'data-original', 'src'].map((name) =>
            attribute(tag, name),
          ),
          ...['data-srcset', 'srcset'].map((name) => firstOf(attribute(tag, name))),
        ].find((value) => value && !value.startsWith('data:'));
        const url = absolute(address ?? '', page);
        if (!url || url.protocol !== 'https:' || url.href.length > 1900) return ' ';
        if (/\.(svg|gif)$|logo|icon|sprite/i.test(url.pathname)) return ' ';
        let place = photos.findIndex((photo) => photo.url === url.href);
        if (place < 0) {
          if (photos.length >= MAX_PICTURES) return ' ';
          place = photos.length;
          photos.push({
            url: url.href,
            thumb: url.href,
            sig: sign(url.href, url.href),
            site: new URL(page).hostname,
          });
        }
        return ` [img ${place + 1}: ${attribute(tag, 'alt').slice(0, 80)}] `;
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
// Other numbers on a front page can be anything, such as a place on a map.
const SURE_PRICE = /[€£$]\s?\d|\d\s?[€£$]/g;
const MENU_WORD =
  /\b(carta|cartas|men[uúù]s?|speisekarte|comida|food|platos|plats|dishes|productos)\b/i;
// Pages that also have "menu" or "carta" in their name, but are not what someone eats today.
const OTHER_PAGE =
  /navidad|nadal|nochevieja|christmas|regalo|gift|grupos?\b|groups?\b|event|al[eé]rg|nutri|legal|cookie|privac|franqui|infantil|kids|reserv|blog|noticia|trabaja/i;
const LANGUAGE = /^(es|en|ca|cat|eu|gl|fr|de|it|pt|nl|ru)(-[a-z]{2})?$/i;

const words = (path: string) => decodeURIComponentSafe(path).replace(/[-_/.+]/g, ' ');

function decodeURIComponentSafe(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

const languageOf = (url: URL) =>
  url.pathname
    .split('/')
    .find((part) => LANGUAGE.test(part))
    ?.toLowerCase() ?? '';

// All links of a page to other pages, with the words on them.
function linksOf(html: string, page: string) {
  const here = page.split('#')[0]!;
  const links = new Map<string, { url: URL; text: string }>();
  for (const [, tag, inside] of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const url = absolute(attribute(` ${tag}`, 'href'), page);
    if (!url || url.protocol !== 'https:') continue;
    url.hash = '';
    if (url.href === here) continue;
    // The same page is often linked twice, once by a picture without words.
    const before = links.get(url.href)?.text ?? '';
    const text = `${before} ${decodeEntities(inside!.replace(/<[^>]*>/g, ' '))}`.slice(0, 300);
    links.set(url.href, { url, text });
  }
  return [...links.values()];
}

// Finds the link that most likely leads to the menu, for example on a front page.
export function menuLink(html: string, page: string) {
  const language = languageOf(new URL(page));
  let best: { href: string; points: number } | null = null;
  for (const { url, text } of linksOf(html, page)) {
    const isPdf = /\.pdf$/i.test(url.pathname);
    let points =
      (MENU_WORD.test(text) ? 2 : 0) +
      (MENU_WORD.test(words(url.pathname)) ? 2 : 0) +
      // The "carta" is what people order from. "Menús" are often only for groups.
      (/\bcartas?\b/i.test(`${text} ${words(url.pathname)}`) ? 2 : 0) +
      (isPdf ? 1 : 0);
    if (points < 2) continue;
    if (OTHER_PAGE.test(`${text} ${words(url.pathname)}`)) points -= 3;
    // The same menu in another language comes second.
    if (languageOf(url) && languageOf(url) !== language) points -= 1;
    // The overview of a menu has a shorter address than one of its parts.
    points -= url.pathname.length / 1000;
    if (points > (best?.points ?? 0)) best = { href: url.href, points };
  }
  return best?.href ?? null;
}

// The start of the address that all pages of one menu share, such as "/es/carta" for "/es/carta/pizza".
function menuPath(url: URL) {
  const parts = url.pathname.replace(/\/$/, '').split('/');
  const place = parts.findIndex((part) => MENU_WORD.test(words(part)));
  return place > 0 ? parts.slice(0, place + 1).join('/') : null;
}

// Finds the pages a menu is split into. They lie one step below it, or differ only in their category.
export function menuParts(html: string, page: string) {
  const here = new URL(page);
  const base = menuPath(here);
  const own = here.pathname.replace(/\/$/, '');
  const parts = new Map<string, string>();
  for (const { url, text } of linksOf(html, page)) {
    if (url.host !== here.host || /\.\w{2,4}$/.test(url.pathname)) continue;
    const path = url.pathname.replace(/\/$/, '');
    const below = base && path.startsWith(`${base}/`) && !path.slice(base.length + 1).includes('/');
    const isCategory =
      path === own && /[?&][^=]*(categ|secci|section|famil)[^=]*=/i.test(url.search);
    if (!(below && !url.search) && !isCategory) continue;
    if (path === own && !url.search) continue;
    if (OTHER_PAGE.test(`${text} ${words(path.slice((base ?? '').length))}`)) continue;
    // The same page can be linked with and without a slash at the end.
    if (!parts.has(path + url.search)) parts.set(path + url.search, url.href);
  }
  return [...parts.values()].slice(0, MAX_PARTS);
}

// Takes out what stands on most pages, such as the navigation and the footer.
export function withoutRepeats(texts: string[]) {
  if (texts.length < 3) return texts;
  const seen = new Map<string, number>();
  for (const text of texts)
    for (const line of new Set(text.split('\n'))) seen.set(line, (seen.get(line) ?? 0) + 1);
  const often = Math.max(3, texts.length * 0.6);
  return texts.map((text) =>
    text
      .split('\n')
      .filter((line) => seen.get(line)! < often)
      .join('\n'),
  );
}

// Opens one address and says what it is.
async function open(address: string, signal: AbortSignal) {
  const response = await safeFetch(address, signal, 'text/html,application/pdf,image/*;q=0.8');
  if (!response.ok) {
    await response.body?.cancel();
    throw new Problem('no-menu');
  }
  const bytes = await readLimited(response, MAX_BYTES);
  const type = imageType(bytes);
  if (type) return { form: 'picture', bytes, type } as const;
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return { form: 'pdf', bytes } as const;
  const charset = /charset=([\w-]+)/i.exec(response.headers.get('content-type') ?? '')?.[1];
  let html: string;
  try {
    html = new TextDecoder(charset ?? 'utf-8').decode(bytes);
  } catch {
    html = bytes.toString('utf8');
  }
  return { form: 'page', html, address: response.address } as const;
}

// Opens the other pages of a menu, a few at a time. One that fails is left out.
async function openParts(parts: string[], signal: AbortSignal) {
  const pages: ({ html: string; address: string } | null)[] = parts.map(() => null);
  let next = 0;
  const work = async () => {
    while (next < parts.length) {
      const place = next++;
      const found = await open(parts[place]!, signal).catch(() => null);
      if (found?.form === 'page') pages[place] = found;
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return pages.filter((page) => page !== null);
}

// Opens a web address and finds the menu there, going up to two links deeper if needed.
export async function openWebMenu(
  address: string,
  signal: AbortSignal,
  deeper = 2,
): Promise<WebMenu> {
  const found = await open(address, signal);
  if (found.form !== 'page') return found;

  const { html } = found;
  const parts = menuParts(html, found.address);
  const photos: FoundPhoto[] = [];
  const main = pageToText(html, found.address, photos).text;
  // A page with few prices is probably not the menu itself. A front page can show some for a gift card.
  const isMenu = menuPath(new URL(found.address)) !== null;
  const isPoor = (main.match(isMenu ? PRICE : SURE_PRICE)?.length ?? 0) < (isMenu ? 4 : 12);
  if (deeper && parts.length < 2 && isPoor) {
    const link = menuLink(html, found.address);
    // Many menus print no prices online. A page called "carta" is only left for a file.
    if (link && (!isMenu || /\.pdf$/i.test(new URL(link).pathname) || main.length < 2500)) {
      const next = await openWebMenu(link, signal, deeper - 1).catch(() => null);
      if (next) return next;
    }
  }

  const pages = await openParts(parts, signal);
  // The parts come first, because their headings say more than the overview.
  const texts = withoutRepeats([
    ...pages.map((page) => pageToText(page.html, page.address, photos).text),
    main,
  ]);
  let room = MAX_ALL_TEXT;
  const kept = texts.map((text) => {
    const part = text.slice(0, Math.max(0, room));
    room -= part.length;
    return part;
  });
  if (kept.join('').length < MIN_TEXT) throw new Problem('no-menu');
  return { form: 'text', texts: kept.filter(Boolean), photos };
}
