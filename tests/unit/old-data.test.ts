import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { expect, it } from 'vitest';

// Fills the first version of the storage, the way phones still have it.
async function fillOldPhone() {
  const old = new Dexie('platepeek');
  old.version(1).stores({
    menus: 'id, createdAt',
    pages: 'id, menuId',
    dishes: 'id, menuId, saved, own, key',
    photos: 'id, url',
    searches: 'key',
    costs: 'menuId, at',
  });
  const menu = (id: string) => ({ id, cafe: '', source: 'photo', createdAt: 1 });
  await old.table('menus').bulkAdd(['refused', 'offline', 'good'].map(menu));
  await old.table('pages').bulkAdd([
    { id: 'p1', menuId: 'refused', order: 0, status: 'failed', problem: 'no-access' },
    { id: 'p2', menuId: 'offline', order: 0, status: 'failed', problem: 'offline' },
    { id: 'p3', menuId: 'good', order: 0, status: 'done' },
  ]);
  await old.table('dishes').add({ id: 'd', menuId: 'good', name: 'Sopa', saved: 1, note: 'Yum' });
  old.close();
}

it('removes only the empty menus from before the private link, and keeps the rest', async () => {
  await fillOldPhone();
  const { db } = await import('../../src/data/db');
  expect((await db.menus.toArray()).map(({ id }) => id).sort()).toEqual(['good', 'offline']);
  expect((await db.pages.toArray()).map(({ id }) => id).sort()).toEqual(['p2', 'p3']);
  expect(await db.dishes.get('d')).toMatchObject({ note: 'Yum', setId: '', groupIds: [], old: 0 });
});
