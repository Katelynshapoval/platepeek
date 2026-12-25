import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';
import { db } from '../../src/data/db';
import * as data from '../../src/data/menus';
import { photoSource } from '../../src/lib/photo-source';
import { keepPhoto } from '../../src/lib/photos';
import { useBrowser } from './browser';

vi.mock('../../src/lib/image', async (original) => ({
  ...(await original<typeof import('../../src/lib/image')>()),
  preparePhoto: vi.fn(async (file: Blob) => file),
}));

const picture = new Blob(['x']);
const found = (url: string, site?: string) => ({ url, thumb: url, sig: 's', site });

beforeEach(async () => {
  useBrowser();
  vi.stubGlobal('fetch', async () => new Response('picture'));
  await Promise.all(db.tables.map((table) => table.clear()));
});

it('names the source of a photo', async () => {
  const from = async (id: Promise<string>) => photoSource(await id);
  expect(await from(data.addPhoto(picture, true))).toEqual({ name: 'My photo', site: '' });
  expect(await from(keepPhoto(found('https://i.co/1', 'www.recetas.es'), 'search'))).toEqual({
    name: 'Google Images',
    site: 'recetas.es',
    doubt: 'Least reliable, just an example',
  });
  expect(await from(keepPhoto(found('https://i.co/2', 'www.vips.es'), 'website'))).toEqual({
    name: 'Their website',
    site: 'vips.es',
  });
  expect(await from(keepPhoto(found('https://i.co/3'), 'review'))).toMatchObject({
    name: 'Google review',
  });
  expect(await photoSource('gone')).toBeNull();
});

it('keeps the better source when a photo is found twice', async () => {
  const id = await keepPhoto(found('https://i.co/1'), 'search');
  expect(await keepPhoto(found('https://i.co/1', 'vips.es'), 'website')).toBe(id);
  await keepPhoto(found('https://i.co/1', 'other.es'), 'search');
  expect(await photoSource(id)).toEqual({ name: 'Their website', site: 'vips.es' });
});

it('works out the source of photos saved by older versions', async () => {
  const review = await data.addPhoto(picture, false, 'https://lh3.googleusercontent.com/a');
  const search = await data.addPhoto(picture, false, 'https://www.recetas.es/a.jpg');
  const web = await data.addPhoto(picture, false, 'https://www.vips.es/a.jpg');
  const menu = await data.createMenu('web', 'VIPS', [{ link: 'x', continues: false }]);
  await data.addReadDish(
    { menuId: menu, pageId: (await data.menuPages(menu))[0]!.id, continues: false },
    {
      name: 'Club',
      price: '',
      ingredients: [],
      printed: true,
      kind: 'savoury',
      photo: found('https://www.vips.es/a.jpg'),
    },
  );
  expect(await photoSource(review)).toMatchObject({
    name: 'Google review',
    doubt: 'Might be another dish',
  });
  expect(await photoSource(search)).toEqual({
    name: 'Google Images',
    site: 'recetas.es',
    doubt: 'Least reliable, just an example',
  });
  expect(await photoSource(web)).toEqual({ name: 'Their website', site: 'vips.es' });
});
