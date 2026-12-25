import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as findPlace } from '../../api/place';
import { POST as placePhotos } from '../../api/place-photos';
import { POST as readLink } from '../../api/read-link';
import { parseLine } from '../../server/menu-reader';
import { menuLink, openWebMenu, pageToText } from '../../server/web-menu';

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
      expect((await handler(ask({ cafe: 'A', place: 'B' }, 'wrong'))).status).toBe(401);
    expect(outside).not.toHaveBeenCalled();
  });

  it('offers up to three cafés and leaves out odd ones', async () => {
    const place = (id: number) => ({
      placeId: `${id}`,
      title: `Bar ${id}`,
      website: 'javascript:x',
    });
    outside.mockResolvedValue(Response.json({ places: [{}, ...[1, 2, 3, 4].map(place)] }));
    const { places } = await (await findPlace(ask({ cafe: 'Bar', town: 'Madrid' }))).json();
    expect(places).toHaveLength(3);
    expect(places[0]).toEqual({ id: '1', name: 'Bar 1', address: '', website: '' });
  });
});
