import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { GuestQuestion } from '../../shared/types';
import { db } from '../../src/data/db';
import * as data from '../../src/data/menus';
import { findCafePhotos, linkIn, takePlacePhotos } from '../../src/lib/cafe-photos';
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
const review = (id: string, text: string, stars: number) => ({
  id,
  author: 'Ana',
  stars,
  date: '2026-10-17',
  text,
  link: '',
});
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
        searches: 3,
        places: [{ id: 'x', name: 'Bar', address: '', website: 'https://bar.es' }],
      });
    if (path === '/api/place-photos')
      return Response.json({
        searches: 5,
        reviews: [review('r1', 'La paella, buenísima', 5), review('r2', 'Bien todo', 3)],
        photos: [
          { photo: photo('guest'), caption: 'Paella', text: '', review: 'r1' },
          { photo: photo('guest-soup'), caption: 'Sopa', text: '', review: 'r2' },
          { photo: photo('room'), caption: '', text: '', review: 'r2' },
        ],
      });
    // The AI finds dishes by their caption here, and reviews by their text.
    if (path === '/api/match-guests') {
      const { dishes, reviews, photos } = body as GuestQuestion;
      const place = (text: string) =>
        dishes.findIndex(({ name }) => text.toLowerCase().includes(name.toLowerCase()));
      const seen = photos.flatMap(({ caption }, index) =>
        place(caption) < 0
          ? []
          : [{ photo: index, shows: caption, dish: place(caption), points: 3 }],
      );
      const mentions = reviews
        .map((text, index) => ({ review: index, dish: place(text) }))
        .filter(({ dish }) => dish >= 0);
      return Response.json({ photos: seen, mentions, cost: 0.001 });
    }
    if (path === '/api/photos') return Response.json({ photos: [photo('online')], searches: 1 });
    return website();
  });
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => vi.unstubAllGlobals());

// A menu whose three dishes are all on the screen, and so ask for photos at once.
async function openMenu(photoLink: string) {
  const id = await data.createMenu('photo', 'Bar', [{ link: 'x', continues: false }]);
  const [page] = await data.menuPages(id);
  for (const name of ['Sopa', 'Paella', 'Flan'])
    await data.addReadDish(
      { menuId: id, pageId: page!.id, continues: false },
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
  expect(asked).toEqual(['place', 'read-link', 'place-photos', 'match-guests', 'search Flan']);
  // Three searches for the café, five for its reviews and one for the flan.
  expect((await db.costs.toArray())[0]).toMatchObject({ searches: 9, pages: 0 });
  // The link stays for later, and what guests wrote is on the dish they wrote about.
  const [menu] = await db.menus.toArray();
  expect(menu).toMatchObject({ photoLink: '', cafeLink: MAPS });
  expect(menu!.place!.photos.map(({ shows }) => shows)).toEqual(['Paella', 'Sopa', '']);
  const dishes = await data.menuDishes(menu!.id);
  expect(dishes.map(({ reviews = [] }) => reviews.map(({ id }) => id))).toEqual([[], ['r1'], []]);
});

it('looks at the same café again for a new dish, without paying for its reviews twice', async () => {
  await openMenu(MAPS);
  asked = [];
  const [menu] = await db.menus.toArray();
  const id = await data.addDish(menu!, { name: 'Fabada' });
  await data.lookAtCafeAgain(menu!.id);
  website = () => new Response('{"type":"done","cost":0}\n');
  await findCafePhotos((await db.menus.get(menu!.id))!);
  wantPhotos(id);
  await vi.waitFor(async () => expect((await db.dishes.get(id))!.photoState).toBe('ready'));
  expect(asked).toEqual(['read-link', 'match-guests', 'search Fabada']);
});

it('says nothing and asks nobody when every dish has a photo', async () => {
  await openMenu(MAPS);
  asked = [];
  const [menu] = await db.menus.toArray();
  await data.lookAtCafeAgain(menu!.id);
  await findCafePhotos((await db.menus.get(menu!.id))!);
  expect(asked).toEqual([]);
  expect((await db.menus.get(menu!.id))!.photoLink).toBe('');
});

it('looks at the café again when photos are switched off and on', async () => {
  await openMenu(MAPS);
  const { id } = (await db.menus.toArray())[0]!;
  await data.setPhotos(id, false);
  expect((await db.menus.get(id))!.photoLink).toBe('');
  await data.setPhotos(id, true);
  expect((await db.menus.get(id))!.photoLink).toBe(MAPS);
});

it('never brings back a deleted photo, and keeps the chosen one in front', async () => {
  await openMenu(MAPS);
  const [menu] = await db.menus.toArray();
  const [, paella] = await data.menuDishes(menu!.id);
  const [guest] = paella!.photoIds;
  await data.removePhoto(paella!.id, guest!);
  const mine = await data.addPhoto(new Blob(['x']), false, 'https://p.test/mine', {
    from: 'search',
  });
  await data.pickPhoto(paella!.id, mine);
  await takePlacePhotos(menu!.id, menu!.place!);
  expect((await db.dishes.get(paella!.id))!.photoIds).toEqual([mine]);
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
