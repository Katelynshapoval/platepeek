import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as findPlace } from '../../api/place';
import { POST as placePhotos } from '../../api/place-photos';
import { POST as readLink } from '../../api/read-link';
import { parseGuestLine } from '../../server/guest-match';
import { openMapsLink, readMapsLink } from '../../server/maps-link';
import type { ReadEvent } from '../../shared/types';
import { matchMenuPhotos, parseLine, readMenuText, toPieces } from '../../server/menu-reader';
import {
  menuLink,
  menuParts,
  openWebMenu,
  pageToText,
  withoutRepeats,
} from '../../server/web-menu';

const CODE = 'a'.repeat(43);
const outside = vi.fn<typeof fetch>();

vi.mock('node:dns/promises', () => ({
  lookup: async (host: string) => [
    { address: host.startsWith('inside') ? '10.0.0.5' : '93.184.215.14' },
  ],
}));

beforeEach(() => {
  vi.stubGlobal('fetch', outside);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('ACCESS_CODES', `me:${CODE}`);
  vi.stubEnv('SIGNING_SECRET', 's'.repeat(43));
  vi.stubEnv('OPENROUTER_API_KEY', 'key');
  vi.stubEnv('SERPER_API_KEY', 'key');
  vi.stubEnv('SERPAPI_API_KEY', '');
  vi.stubEnv('LANGSMITH_API_KEY', '');
});
afterEach(() => {
  outside.mockReset();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const ask = (body: unknown, code = CODE) =>
  new Request('http://localhost/api', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'x-platepeek-code': code },
  });
const html = (body: string) =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const signal = new AbortController().signal;

describe('pages of a website', () => {
  it('keeps the words and numbers the photos', () => {
    const { text, photos } = pageToText(
      `<head><title>x</title></head><script>var price = 5</script>
       <h2>Tapas</h2><li>Jam&oacute;n &amp; queso <b>8,50&nbsp;&euro;</b></li>
       <img src="data:image/png;base64,x" data-src="/ham.jpg" alt="Jamón"><img src="/logo.png">`,
      'https://bar.es/carta',
    );
    expect(text).toBe('Tapas\nJamón & queso 8,50 €\n[img 1: Jamón]');
    expect(photos.map(({ url }) => url)).toEqual(['https://bar.es/ham.jpg']);
  });

  it('finds the link to the menu', () => {
    const page = `<a href="/contact">Contact</a><a href="/files/carta-2026.pdf">Nuestra carta</a>
      <a href="http://bar.es/menu">Menu</a><a href="javascript:x()">Menu</a>`;
    expect(menuLink(page, 'https://bar.es/')).toBe('https://bar.es/files/carta-2026.pdf');
    expect(menuLink('<a href="/about">About</a>', 'https://bar.es/')).toBeNull();
  });

  it('goes one link deeper when the first page has no prices', async () => {
    outside.mockResolvedValueOnce(html('<a href="/carta">Carta</a>'));
    outside.mockResolvedValueOnce(html(`<li>Sopa 5,00 €</li>`.repeat(30)));
    const menu = await openWebMenu('https://bar.es/', signal);
    expect(menu).toMatchObject({ form: 'text' });
    expect(outside).toHaveBeenCalledTimes(2);
  });

  it('opens a menu that is a PDF', async () => {
    outside.mockResolvedValueOnce(new Response('%PDF-1.7 ...'));
    expect((await openWebMenu('https://bar.es/a.pdf', signal)).form).toBe('pdf');
  });

  it('says so when there is no menu, and never opens an address inside a network', async () => {
    const codes = async (response: Response) =>
      (await response.text())
        .split('\n')
        .filter(Boolean)
        .map((line) => (JSON.parse(line) as { code?: string }).code);
    outside.mockResolvedValue(html('<div id="root"></div>'));
    expect(await codes(await readLink(ask({ url: 'https://bar.es/' })))).toEqual(['no-menu']);
    outside.mockClear();
    await readLink(ask({ url: 'https://inside.es/' })).then((response) => response.text());
    expect(outside).not.toHaveBeenCalled();
  });
});

describe('what the AI sends', () => {
  it('tells a name and its description apart', () => {
    const name = 'Siempre corazón: Corazón de alcachofa con crema de almendras y trufa';
    expect(parseLine(JSON.stringify({ name }))).toMatchObject({
      dish: { name: 'Siempre corazón', description: /^Corazón de alcachofa/ },
    });
  });

  it('knows set menus, and photos only by their number', () => {
    expect(parseLine('{"menu":"Menú del día","price":"14 €"}')).toMatchObject({ type: 'set' });
    const photo = { url: 'https://a.b/1.jpg', thumb: 'https://a.b/1.jpg', sig: 's' };
    expect(parseLine('{"name":"A","img":1}', [photo])).toMatchObject({ dish: { photo } });
    const other = parseLine('{"name":"A","img":7}', [photo]);
    expect(other).not.toHaveProperty('dish.photo');
  });
});

describe('Google Maps', () => {
  it('refuses strangers', async () => {
    for (const handler of [findPlace, placePhotos])
      expect((await handler(ask({ link: 'x', place: 'B' }, 'wrong'))).status).toBe(401);
    expect(outside).not.toHaveBeenCalled();
  });

  it('offers up to three cafés and leaves out odd ones', async () => {
    const place = (id: number) => ({
      placeId: `${id}`,
      title: `Bar ${id}`,
      website: 'javascript:x',
    });
    outside.mockResolvedValue(Response.json({ places: [{}, ...[1, 2, 3, 4].map(place)] }));
    const link = 'https://www.google.com/maps/search/Bar+Madrid/';
    const { places } = await (await findPlace(ask({ link }))).json();
    expect(places).toHaveLength(3);
    expect(places[0]).toEqual({ id: '1', name: 'Bar 1', address: '', website: '' });
  });
});

describe('reviews of guests', () => {
  const review = (id: string, extra = {}) => ({ id, rating: 5, snippet: `Text ${id}`, ...extra });
  const media = (name: string, caption?: string) => ({
    imageUrl: `https://g.com/${name}.jpg`,
    caption,
  });

  it('reads the most relevant and the newest ones, each review once', async () => {
    const asked: { sortBy: string; hl: string }[] = [];
    outside.mockImplementation(async (_, init) => {
      const body = JSON.parse(String(init!.body)) as (typeof asked)[number];
      asked.push(body);
      const id = body.sortBy === 'newest' ? 'new' : `${asked.length}`;
      const reviews = [
        review('same', { media: [media('a'), media('flan', 'Flan')] }),
        review(id, { user: { name: 'Ana' }, isoDate: '2026-10-17T10:00:00Z' }),
      ];
      return Response.json({ reviews, nextPageToken: 'n' });
    });
    const body = { id: 'x'.repeat(20), language: 'es' };
    const { reviews, photos, searches } = await (await placePhotos(ask(body))).json();
    expect(searches).toBe(5);
    expect(asked.map(({ sortBy }) => sortBy).sort()).toEqual([
      ...Array<string>(4).fill('mostRelevant'),
      'newest',
    ]);
    expect(asked.every(({ hl }) => hl === 'es')).toBe(true);
    expect(reviews).toHaveLength(6);
    const newest = reviews.find(({ id }: { id: string }) => id === 'new');
    expect(newest).toMatchObject({ author: 'Ana', stars: 5, date: '2026-10-17' });
    // Those with a caption come first, and every photo knows its review.
    expect(photos).toMatchObject([{ caption: 'Flan', review: 'same' }, { caption: '' }]);
  });

  it('asks SerpApi first, and Serper only when SerpApi has no searches left', async () => {
    vi.stubEnv('SERPAPI_API_KEY', 'key');
    let left = true;
    const asked: string[] = [];
    outside.mockImplementation(async (address) => {
      const { hostname, searchParams } = new URL(String(address));
      asked.push(hostname);
      if (hostname !== 'serpapi.com')
        return Response.json({ places: [{ placeId: 'p', title: 'Bar' }], reviews: [review('b')] });
      if (!left) return Response.json({ error: 'No searches left' }, { status: 429 });
      if (searchParams.get('engine') === 'google_maps') {
        expect(searchParams.get('data_cid')).toBe('12345678');
        return Response.json({ place_results: { place_id: 'p', title: 'Bar' } });
      }
      const images = ['https://g.com/a.jpg'];
      const found = { review_id: 'a', iso_date: '2026-10-17T10:00:00Z', rating: 4, images };
      return Response.json({ reviews: [found], serpapi_pagination: { next_page_token: 'n' } });
    });
    const place = async () =>
      (await findPlace(ask({ link: 'https://maps.google.com/?cid=12345678' }))).json();
    const reviews = async () =>
      (await placePhotos(ask({ id: 'x'.repeat(20), language: 'es' }))).json();

    expect(await place()).toMatchObject({ places: [{ id: 'p', name: 'Bar' }], searches: 1 });
    expect(await reviews()).toMatchObject({
      reviews: [{ id: 'a', stars: 4, date: '2026-10-17' }],
      photos: [{ review: 'a', photo: { url: 'https://g.com/a.jpg' } }],
      searches: 3,
    });
    expect(asked).not.toContain('google.serper.dev');

    left = false;
    expect(await place()).toMatchObject({ places: [{ id: 'p' }], searches: 3 });
    expect((await reviews()).reviews).toMatchObject([{ id: 'b' }]);
  });

  it('understands which dish a photo shows, and ignores numbers that do not exist', () => {
    const amounts = { dishes: 3, photos: 2, reviews: 1 };
    const read = (line: object) => parseGuestLine(JSON.stringify(line), amounts);
    expect(read({ img: 2, shows: 'crêpe', dish: 3, sure: true, alone: true })).toEqual({
      type: 'photo',
      photo: 1,
      shows: 'crêpe',
      dish: 2,
      points: 3,
    });
    expect(read({ img: 1, shows: 'soup', dish: null })).toMatchObject({ dish: null, points: 1 });
    expect(read({ review: 1, dish: 2 })).toEqual({ type: 'review', review: 0, dish: 1 });
    for (const wrong of [{ img: 9, dish: 1 }, { review: 1, dish: 9 }, { review: 1 }])
      expect(read(wrong)).toBeNull();
  });
});

describe('menus split over several pages', () => {
  const page = 'https://bar.es/es/carta';
  const link = (href: string, text = 'x') => `<a href="${href}">${text}</a>`;

  it('finds the parts, but no other pages', () => {
    const list = [
      link('/es/carta/pizzas'),
      link('/es/carta/pizzas/'),
      link('/es/carta/postres#top'),
      link('/es/carta/pizzas/margarita'),
      link('/es/carta/alergenos'),
      link('/es/contacto'),
      link('https://other.es/es/carta/x'),
    ];
    expect(menuParts(list.join(''), page)).toEqual([
      'https://bar.es/es/carta/pizzas',
      'https://bar.es/es/carta/postres',
    ]);
    expect(menuParts(link('/precios?category=pastas'), 'https://bar.es/precios')).toEqual([
      'https://bar.es/precios?category=pastas',
    ]);
  });

  it('prefers the carta over group menus and Christmas', () => {
    const list = [
      link('/menus/', 'Menús'),
      link('/menus-navidad/', 'Carta de Navidad'),
      link('/carta/', ''),
      link('/carta/', 'Carta'),
    ];
    expect(menuLink(list.join(''), 'https://bar.es/')).toBe('https://bar.es/carta/');
  });

  it('leaves out what stands on every page', () => {
    const texts = ['Reservas\nSopa', 'Reservas\nFlan', 'Reservas\nPaella'];
    expect(withoutRepeats(texts)).toEqual(['Sopa', 'Flan', 'Paella']);
  });

  it('cuts long text between two lines', () => {
    const lines = Array.from({ length: 900 }, (_, index) => `Plato ${index} 9,00 €`);
    const pieces = toPieces([lines.join('\n')]);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join('').trim().split('\n')).toEqual(lines);
  });
});

describe('the answers of the AI', () => {
  const answer = (...lines: object[]) => {
    const content = lines.map((line) => JSON.stringify(line)).join('\n');
    const data = { choices: [{ delta: { content } }], usage: { cost: 0.001 } };
    return new Response(`data: ${JSON.stringify(data)}\n`);
  };
  const dish = (name: string, price: string | null) => ({
    name,
    price,
    section: null,
    description: null,
    ingredients: [],
    printed: true,
    kind: 'savoury',
    look: null,
  });
  const long = (text: string) => `${text}\n${'x'.repeat(6000)}`;

  it('reads pieces in order and leaves out dishes shown twice', async () => {
    outside.mockImplementation(async (_, init) => {
      const first = String(init?.body).includes('FIRST');
      // The first piece is the slowest one.
      if (first) await new Promise((done) => setTimeout(done, 30));
      return first
        ? answer(dish('Vino', '3 €'), dish('Vino', '15 €'), dish('Sopa', '5 €'))
        : answer(dish('SOPA', null), dish('Flan', '4 €'));
    });
    const events: ReadEvent[] = [];
    const texts = [long('FIRST'), long('SECOND')];
    const { cost } = await readMenuText(texts, [], 'key', (event) => events.push(event), signal);
    const names = events.flatMap((event) => (event.type === 'dish' ? [event.dish.name] : []));
    expect(names).toEqual(['Vino', 'Vino', 'Sopa', 'Flan']);
    expect(cost).toBeCloseTo(0.002);
  });

  it('says so if a piece is missing', async () => {
    outside.mockImplementation(async (_, init) =>
      String(init?.body).includes('FIRST')
        ? answer(dish('Sopa', '5 €'))
        : new Response('', { status: 500 }),
    );
    const read = readMenuText([long('FIRST'), long('SECOND')], [], 'key', () => {}, signal);
    await expect(read).rejects.toThrow();
  });

  it('gives each known dish one photo that exists', async () => {
    const photos = ['a', 'b'].map((name) => ({ url: name, thumb: name, sig: 's' }));
    outside.mockImplementation(async () =>
      answer({ dish: 2, img: 1 }, { dish: 2, img: 2 }, { dish: 1, img: 9 }, { dish: 7, img: 1 }),
    );
    const events: ReadEvent[] = [];
    const text = ['[img 1: Sopa] Sopa'];
    await matchMenuPhotos(text, photos, ['Flan', 'Sopa'], 'key', (e) => events.push(e), signal);
    expect(events).toEqual([{ type: 'photo', dish: 1, photo: photos[0] }]);
    // The same dish in two set menus gets the photo twice.
    events.length = 0;
    const twice = ['Sopa', 'Flan', 'Pan', 'flan'];
    await matchMenuPhotos(text, photos, twice, 'key', (e) => events.push(e), signal);
    expect(events.map((event) => event.type === 'photo' && event.dish)).toEqual([1, 3]);
  });

  it('never takes a comment for a dish', () => {
    const read = (name: string) => parseLine(JSON.stringify(dish(name, null)));
    for (const name of ['Consulta nuestros alérgenos', 'IVA incluido', 'Elige tu guarnición'])
      expect(read(name)).toBeNull();
    for (const name of ['Hoy no me puedo levantar', 'Croquetas de la abuela', 'Vino de la casa'])
      expect(read(name)).toMatchObject({ type: 'dish' });
  });
});

describe('links to Google Maps', () => {
  const read = (link: string) => readMapsLink(new URL(link));
  const long =
    'https://www.google.com/maps/place/Casa+Lucio/@40.4120839,-3.7096356,17z/data=!3m1!4b1!4m6!3m5!1s0xd41882c5525318d:0xeb780a568fee9de4!8m2!3d40.4!4d-3.7!16s';

  it('finds the ID of the café in every kind of link', () => {
    const cid = '16967322963016588772';
    expect(read(long)).toEqual({ cid });
    expect(read(`https://maps.google.com/?cid=${cid}`)).toEqual({ cid });
    expect(
      read('https://maps.google.com?q=Casa+Lucio&ftid=0xd41882c5525318d:0xeb780a568fee9de4'),
    ).toEqual({ cid });
    expect(read('https://www.google.com/maps/place/?q=place_id:ChIJjTElVSyIQQ0R5J3u')).toEqual({
      placeId: 'ChIJjTElVSyIQQ0R5J3u',
    });
  });

  it('uses the name if there is no ID, but not a bare spot on the map', () => {
    expect(read('https://www.google.es/maps/search/Bar+Pep%C3%A9/@40.41,-3.70,17z')).toEqual({
      q: 'Bar Pepé',
      ll: '@40.41,-3.70,17z',
    });
    expect(read('https://www.google.com/maps/place/40.41,-3.70')).toBeNull();
    expect(read('https://www.google.com/maps')).toBeNull();
  });

  it('follows a short link, also past the page about cookies', async () => {
    const to = (location: string) => new Response(null, { status: 302, headers: { location } });
    outside.mockResolvedValueOnce(
      to(`https://consent.google.com/ml?continue=${encodeURIComponent(long)}`),
    );
    const text = 'Casa Lucio\nhttps://maps.app.goo.gl/AbC123';
    expect(await openMapsLink(text, signal)).toEqual({ cid: '16967322963016588772' });
    expect(outside).toHaveBeenCalledTimes(1);
  });

  it('never opens anything but Google', async () => {
    for (const link of [
      'https://evil.com/maps?cid=16967322963016588772',
      'https://google.com.evil.com/maps',
      'https://maps.app.goo.gl:8443/x',
      'hello',
    ])
      expect(await openMapsLink(link, signal)).toBeNull();
    expect(outside).not.toHaveBeenCalled();
    outside.mockResolvedValue(
      new Response(null, { status: 302, headers: { location: 'https://10.0.0.1/' } }),
    );
    expect(await openMapsLink('https://maps.app.goo.gl/x', signal)).toBeNull();
    expect(outside).toHaveBeenCalledTimes(1);
  });
});
