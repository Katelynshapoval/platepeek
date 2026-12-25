import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import * as data from '../../src/data/menus';
import { findCafePhotos, linkIn } from '../../src/lib/cafe-photos';
import { photoSource } from '../../src/lib/photo-source';
import { wantPhotos } from '../../src/lib/photos';
import { useBrowser } from './browser';

vi.mock('../../src/lib/image', async (original) => ({
  ...(await original<typeof import('../../src/lib/image')>()),
  preparePhoto: vi.fn(async (file: Blob) => file),
}));

const MAPS = 'https://maps.app.goo.gl/AbC';
const photo = (name: string) => {
  const url = `https://p.test/${name}`;
  return { url, thumb: url, sig: 's' };
};
let asked: string[];
let website: () => Response;

beforeEach(async () => {
  useBrowser();
  asked = [];
  website = () =>
    new Response(
      `${JSON.stringify({ type: 'photo', dish: 0, photo: photo('web') })}\n{"type":"done","cost":0}\n`,
    );
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (path === '/api/photo') return new Response('picture');
    const body = JSON.parse(init.body as string);
    asked.push(path === '/api/photos' ? `search ${body.dish}` : path.slice(5));
    if (path === '/api/place')
      return Response.json({
        places: [{ id: 'x', name: 'Bar', address: '', website: 'https://bar.es' }],
      });
    if (path === '/api/place-photos')
      return Response.json({
        photos: [
          { photo: photo('guest'), caption: 'Paella', text: '' },
          { photo: photo('guest-soup'), caption: 'Sopa', text: '' },
        ],
      });
    if (path === '/api/photos') return Response.json({ photos: [photo('online')] });
    return website();
  });
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => vi.unstubAllGlobals());

// A menu whose three dishes are all on the screen, and so ask for photos at once.
async function openMenu(photoLink: string) {
  const id = await data.createMenu('photo', 'Bar', [{ link: 'x', continues: false }]);
  for (const name of ['Sopa', 'Paella', 'Flan'])
    await data.addReadDish(
      { menuId: id, pageId: 'p', continues: false },
      { name, price: '', ingredients: [], printed: true, kind: 'savoury' },
    );
  await db.menus.update(id, { photoLink });
  for (const dish of await data.menuDishes(id)) wantPhotos(dish.id);
  await findCafePhotos((await db.menus.get(id))!);
  await vi.waitFor(async () => {
    const dishes = await data.menuDishes(id);
    expect(dishes.every(({ photoState }) => photoState === 'ready')).toBe(true);
  });
  const dishes = await data.menuDishes(id);
  return Promise.all(dishes.map(async ({ photoIds }) => (await photoSource(photoIds[0]!))!.name));
}

it('looks on the website first, then in the reviews, and online for the rest', async () => {
  expect(await openMenu(MAPS)).toEqual(['Their website', 'Google review', 'Google Images']);
  expect(asked).toEqual(['place', 'read-link', 'place-photos', 'search Flan']);
  expect(await db.menus.toArray()).toMatchObject([{ photoLink: '' }]);
});

it('uses a website on its own, without asking Google Maps', async () => {
  expect(await openMenu('https://bar.es')).toEqual([
    'Their website',
    'Google Images',
    'Google Images',
  ]);
  expect(asked[0]).toBe('read-link');
  expect(asked).not.toContain('place');
});

it('goes on when the website cannot be read', async () => {
  website = () => Response.json({ code: 'no-menu' }, { status: 422 });
  expect(await openMenu(MAPS)).toEqual(['Google review', 'Google review', 'Google Images']);
});

it('finds the link in what the Maps app shares', () => {
  expect(linkIn(`Bar Pepe\n${MAPS}`)).toBe(MAPS);
  expect(linkIn('bar.es/carta')).toBe('https://bar.es/carta');
  expect(linkIn('')).toBe('');
  expect(linkIn('hello')).toBeNull();
});
