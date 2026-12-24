import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import { addFavourite, deleteDish, tidy } from '../../src/data/menus';
import * as photos from '../../src/lib/photos';
import { useBrowser } from './browser';

vi.mock('../../src/lib/image', async (original) => ({
  ...(await original<typeof import('../../src/lib/image')>()),
  preparePhoto: vi.fn(async (file: Blob) => file),
}));

const found = (name: string, amount = 5) =>
  Array.from({ length: amount }, (_, index) => {
    const url = `https://p.test/${name}/${index}`;
    return { url, thumb: url, sig: 's' };
  });

const calls = { search: [] as string[], copy: [] as string[] };
let search: (dish: string) => Response;
let copy: (url: string) => Response;
let device: ReturnType<typeof useBrowser>['device'];

beforeEach(async () => {
  ({ device } = useBrowser());
  calls.search = [];
  calls.copy = [];
  search = (dish) => Response.json({ photos: found(dish) });
  copy = () => new Response('picture');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    const body = JSON.parse(init.body as string);
    if (path === '/api/photos') {
      calls.search.push(body.dish);
      return search(body.dish);
    }
    calls.copy.push(body.url);
    return copy(body.url);
  });
  await Promise.all(db.tables.map((table) => table.clear()));
  await photos.retryFailedPhotos();
});
afterEach(() => vi.unstubAllGlobals());

const get = async (id: string) => (await db.dishes.get(id))!;
const settled = (id: string, state: string, amount: number) =>
  vi.waitFor(async () => {
    const dish = await get(id);
    expect([dish.photoState, dish.photoIds.length]).toEqual([state, amount]);
  });

describe('finding photos', () => {
  it('gives a dish three photos, and asks only once however often it is seen', async () => {
    const id = await addFavourite({ name: 'Ramen' });
    for (let i = 0; i < 5; i++) photos.wantPhotos(id);
    await settled(id, 'ready', 3);
    photos.wantPhotos(id);
    expect(calls.search).toEqual(['Ramen']);
    expect(calls.copy).toHaveLength(3);
  });

  it('uses the same photos for the same dish somewhere else', async () => {
    const first = await addFavourite({ name: 'Té verde' });
    photos.wantPhotos(first);
    await settled(first, 'ready', 3);
    const second = await addFavourite({ name: 'TE VERDE' });
    photos.wantPhotos(second);
    await settled(second, 'ready', 3);
    expect((await get(second)).photoIds).toEqual((await get(first)).photoIds);
    expect(calls.search).toHaveLength(1);
    expect(calls.copy).toHaveLength(3);
  });

  it('skips broken photos and takes the next ones', async () => {
    copy = (url) =>
      /[01]$/.test(url) ? Response.json({ code: 'bad-file' }, { status: 400 }) : new Response('p');
    const id = await addFavourite({ name: 'Ramen' });
    photos.wantPhotos(id);
    await settled(id, 'ready', 3);
  });

  it('says there is none when nothing is found or nothing opens', async () => {
    search = (dish) => Response.json({ photos: dish === 'Empty' ? [] : found(dish) });
    copy = () => Response.json({ code: 'bad-file' }, { status: 400 });
    for (const name of ['Empty', 'Broken']) {
      const id = await addFavourite({ name });
      photos.wantPhotos(id);
      await settled(id, 'none', 0);
    }
  });

  it('pauses when no searches are left, and tries again when told to', async () => {
    search = () => Response.json({ code: 'searches' }, { status: 429 });
    const first = await addFavourite({ name: 'A' });
    photos.wantPhotos(first);
    await settled(first, 'failed', 0);
    const second = await addFavourite({ name: 'B' });
    photos.wantPhotos(second);
    await settled(second, 'failed', 0);
    expect(calls.search).toEqual(['A']);

    search = (dish) => Response.json({ photos: found(dish) });
    await photos.retryFailedPhotos();
    expect((await get(first)).photoState).toBe('waiting');
    photos.wantPhotos(first);
    await settled(first, 'ready', 3);
  });

  it('asks nothing without a connection', async () => {
    device.onLine = false;
    const id = await addFavourite({ name: 'Ramen' });
    photos.wantPhotos(id);
    await settled(id, 'failed', 0);
    expect(calls.search).toEqual([]);
  });

  it('copes with a dish that is deleted while its photos load', async () => {
    const id = await addFavourite({ name: 'Ramen' });
    photos.wantPhotos(id);
    await deleteDish(id);
    const next = await addFavourite({ name: 'Udon' });
    photos.wantPhotos(next);
    await settled(next, 'ready', 3);
    expect(await db.dishes.count()).toBe(1);
  });

  it('never points at a photo that a clean-up removed', async () => {
    const ids = await Promise.all(['A', 'B', 'C', 'D'].map((name) => addFavourite({ name })));
    ids.forEach(photos.wantPhotos);
    for (let i = 0; i < 30; i++) await tidy();
    await vi.waitFor(async () => {
      for (const id of ids) {
        const dish = await get(id);
        expect(dish.photoState).not.toBe('waiting');
        const kept = await db.photos.bulkGet(dish.photoIds);
        expect(kept.every(Boolean)).toBe(true);
      }
    });
  });
});

it('puts an own photo first and keeps the others', async () => {
  const id = await addFavourite({ name: 'Ramen' });
  photos.wantPhotos(id);
  await settled(id, 'ready', 3);
  await photos.addOwnPhoto(id, new Blob(['mine']));
  const { photoIds } = await get(id);
  expect(photoIds).toHaveLength(4);
  expect(await db.photos.get(photoIds[0]!)).toMatchObject({ own: true });
});
