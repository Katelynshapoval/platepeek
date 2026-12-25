import 'fake-indexeddb/auto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import * as data from '../../src/data/menus';
import { takeWebsitePhotos } from '../../src/lib/web-photos';
import { useBrowser } from './browser';

vi.mock('../../src/lib/image', async (original) => ({
  ...(await original<typeof import('../../src/lib/image')>()),
  preparePhoto: vi.fn(async (file: Blob) => file),
}));

const photo = (name: string) => {
  const url = `https://bar.es/${encodeURIComponent(name)}.jpg`;
  return { url, thumb: url, sig: 's' };
};
const signal = new AbortController().signal;
let answer: () => Response;

beforeEach(async () => {
  useBrowser();
  vi.stubGlobal('fetch', async (path: string) =>
    path === '/api/photo' ? new Response('picture') : answer(),
  );
  await Promise.all(db.tables.map((table) => table.clear()));
});
afterEach(() => vi.unstubAllGlobals());

// Answers like the server does: the place of a dish in the sent list, with its photo.
const website = (...dishes: number[]) => {
  const lines = [
    ...dishes.map((dish) => ({ type: 'photo', dish, photo: photo(`${dish}`) })),
    { type: 'done', cost: 0.002 },
  ];
  answer = () => new Response(lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
};

async function savedMenu(...names: string[]) {
  const menu = await data.createMenu('photo', 'Bar', [{ link: 'x', continues: false }]);
  const [page] = await data.menuPages(menu);
  for (const name of names)
    await data.addReadDish(
      { menuId: menu, pageId: page!.id, continues: false },
      { name, price: '5 €', ingredients: ['a'], printed: true, kind: 'savoury' },
    );
  await data.addCost(menu, 0.004);
  return menu;
}

it('gives photos to matching dishes and changes nothing else', async () => {
  const menu = await savedMenu('Sopa', 'Paella');
  const [soup, paella] = await data.menuDishes(menu);
  await data.editDish(soup!.id, { note: 'Yum' });
  website(0, 7);
  expect(await takeWebsitePhotos(menu, 'https://bar.es', signal)).toEqual({ used: 1 });
  const dishes = await data.menuDishes(menu);
  expect(dishes).toHaveLength(2);
  expect(dishes[0]).toMatchObject({ name: 'Sopa', price: '5 €', note: 'Yum', photoState: 'ready' });
  expect(dishes[1]).toEqual(paella);
  expect(await db.costs.get(menu)).toMatchObject({ pages: 1, cost: 0.006 });
});

it('keeps an own photo first, and works for a menu without suggested photos', async () => {
  const menu = await savedMenu('Sopa', 'Paella');
  await data.setPhotos(menu, false);
  const [soup] = await data.menuDishes(menu);
  const mine = await data.addPhoto(new Blob(['x']), true);
  await data.setMainPhoto(soup!.id, mine);
  website(0, 1);
  await takeWebsitePhotos(menu, 'https://bar.es', signal);
  const [first, second] = await data.menuDishes(menu);
  expect(first!.photoIds).toHaveLength(2);
  expect(first!.photoIds[0]).toBe(mine);
  expect(second).toMatchObject({ photoState: 'ready' });
});

it('says why nothing came back', async () => {
  const menu = await savedMenu('Sopa');
  answer = () => Response.json({ code: 'no-menu' }, { status: 422 });
  expect(await takeWebsitePhotos(menu, 'https://bar.es', signal)).toEqual({ problem: 'no-menu' });
  website();
  expect(await takeWebsitePhotos(menu, 'https://bar.es', signal)).toEqual({ used: 0 });
});
