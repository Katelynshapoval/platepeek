import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReadDish } from '../../shared/types';
import { db } from '../../src/data/db';
import { addGroup, deleteGroup, setInGroup } from '../../src/data/groups';
import * as data from '../../src/data/menus';
import { cutPoints } from '../../src/lib/image';
import { useBrowser } from './browser';
import { calmName, calmText, count, priceLabel, safeLink, toKey } from '../../src/lib/text';

const picture = new Blob(['x']);
const dish = (
  name: string,
  price: string | null = '€5',
  section: string | null = 'Brunch',
): ReadDish => ({
  name,
  price,
  section,
  ingredients: ['a', 'b'],
  printed: true,
  kind: 'savoury',
});

beforeEach(async () => {
  useBrowser();
  await Promise.all(db.tables.map((table) => table.clear()));
});

const newMenu = () => data.createMenu('photo', 'Marlow', [{ picture, continues: false }]);
// Reads a dish from a page, which is made first if it is not there yet.
async function read(menuId: string, pageId: string, value: ReadDish, continues = false) {
  const page = { id: pageId, menuId, order: 9, picture, continues, status: 'done' as const };
  if (!(await db.pages.get(pageId))) await db.pages.add(page);
  await data.addReadDish({ menuId, pageId, continues }, value);
}

describe('merging dishes', () => {
  it('merges repeats between pages and fills in a missing price', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('Té Verde', null));
    await read(menu, 'p2', dish('Te verde', '€3', 'Bebidas'));
    const dishes = await data.menuDishes(menu);
    expect(dishes).toHaveLength(1);
    expect(dishes[0]).toMatchObject({ name: 'Té Verde', price: '€3', cafe: 'Marlow' });
  });

  it('keeps two sizes with different prices, and the printed order', async () => {
    const menu = await newMenu();
    for (const [name, price] of [
      ['Latte', '€2'],
      ['Latte', '€3'],
      ['Agua', '€1'],
    ] as const)
      await read(menu, 'p1', dish(name, price));
    expect((await data.menuDishes(menu)).map(({ price }) => price)).toEqual(['€2', '€3', '€1']);
  });

  it('adds nothing twice when a page is read again', async () => {
    const menu = await newMenu();
    for (let i = 0; i < 2; i++) await read(menu, 'p1', dish('Ramen'));
    expect(await data.menuDishes(menu)).toHaveLength(1);
  });

  it('carries a section on only within a page or a long screenshot', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('A'));
    await read(menu, 'p1', dish('B', '€1', null));
    await read(menu, 'p2', dish('C', '€1', null), true);
    await read(menu, 'p3', dish('D', '€1', null));
    expect((await data.menuDishes(menu)).map(({ section }) => section)).toEqual([
      'Brunch',
      'Brunch',
      'Brunch',
      '',
    ]);
  });
});

describe('deleting', () => {
  it('removes a menu with its favourites, but nothing from other menus', async () => {
    const menu = await newMenu();
    const other = await newMenu();
    await read(menu, 'p1', dish('Saved'));
    await read(other, 'p2', dish('Other'));
    await data.addFavourite({ name: 'Pancakes', own: 1 });
    const [saved] = await data.menuDishes(menu);
    const [kept] = await data.menuDishes(other);
    for (const { id } of [saved!, kept!]) {
      await data.setMainPhoto(id, await data.addPhoto(picture, true));
      await data.saveDish(id, true);
    }
    await data.deleteMenu(menu);
    await data.tidy();
    expect((await db.dishes.toArray()).map(({ name }) => name).sort()).toEqual([
      'Other',
      'Pancakes',
    ]);
    expect(await db.photos.count()).toBe(1);
    expect((await db.menus.toArray()).map(({ id }) => id)).toEqual([other]);
  });

  it('cleans up a typed dish after its heart is taken away, but never an own meal', async () => {
    const typed = await data.addFavourite({ name: 'Ramen' });
    await data.addFavourite({ name: 'Pancakes', own: 1 });
    await data.saveDish(typed, false);
    await data.tidy();
    expect((await db.dishes.toArray()).map(({ name }) => name)).toEqual(['Pancakes']);
  });

  it('removes a page with its favourites and emptied set menus, and brings all back', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', { ...dish('Sopa'), menu: 'Menú 1', course: 1 });
    await read(menu, 'p1', dish('Flan'));
    await read(menu, 'p2', dish('Paella'));
    const before = await data.menuDishes(menu);
    await data.saveDish(before[1]!.id, true);
    const saved = await data.menuDishes(menu);
    const undo = await data.deletePage('p1');
    expect((await data.menuDishes(menu)).map(({ name }) => name)).toEqual(['Paella']);
    expect(await data.menuSets(menu)).toEqual([]);
    expect(await db.dishes.where({ saved: 1 }).count()).toBe(0);
    await undo();
    expect(await data.menuDishes(menu)).toEqual(saved);
    expect(await data.menuSets(menu)).toHaveLength(1);
  });

  it('removes a set menu with its favourites, but not the same dish on the normal menu', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', { ...dish('Flan'), menu: 'Menú 1', course: 1 });
    await read(menu, 'p1', dish('Flan'));
    const [inSet] = await data.menuDishes(menu);
    await data.saveDish(inSet!.id, true);
    await data.deleteSet((await data.menuSets(menu))[0]!.id);
    expect((await data.menuDishes(menu)).map(({ setId }) => setId)).toEqual(['']);
    expect(await db.dishes.where({ saved: 1 }).count()).toBe(0);
  });

  it('forgets the cost of a deleted menu, also if an answer comes late', async () => {
    const menu = await newMenu();
    await data.addCost(menu, 0.01);
    const undo = await data.deleteMenu(menu);
    await data.addCost(menu, 0.01);
    expect(await db.costs.count()).toBe(0);
    await undo();
    expect(await db.costs.get(menu)).toMatchObject({ cost: 0.01 });
  });

  it('ignores dishes of a page that was deleted while it was read', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('A'));
    await data.deletePage('p1');
    const late = { menuId: menu, pageId: 'p1', continues: false };
    await data.addReadDish(late, dish('Late'));
    expect(await data.menuDishes(menu)).toEqual([]);
  });

  it('ignores dishes that arrive after the menu was deleted', async () => {
    const menu = await newMenu();
    await data.deleteMenu(menu);
    await read(menu, 'p1', dish('Late'));
    expect(await db.dishes.count()).toBe(0);
  });
});

describe('changing', () => {
  it('renames the café on every dish and looks for a photo again after a new name', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('Ramem'));
    const [entry] = await data.menuDishes(menu);
    await db.dishes.update(entry!.id, { photoState: 'none' });
    await data.renameMenu(menu, 'Fern');
    await data.editDish(entry!.id, { name: 'Ramen' });
    expect(await db.dishes.get(entry!.id)).toMatchObject({
      cafe: 'Fern',
      key: 'ramen',
      photoState: 'waiting',
    });
  });

  it('adds up the cost of several pages', async () => {
    const menu = await newMenu();
    await data.addCost(menu, 0.002);
    await data.addCost(menu, 0.003);
    const cost = await db.costs.get(menu);
    expect(cost?.pages).toBe(2);
    expect(cost?.cost).toBeCloseTo(0.005);
    expect(cost?.searches).toBe(0);
  });

  it('only counts searches for menus that were counted from the start', async () => {
    const [old, fresh] = [await newMenu(), await newMenu()];
    await db.costs.put({ menuId: old, cafe: '', at: 1, pages: 1, cost: 0.01 });
    for (const menu of [old, fresh]) {
      await data.addCost(menu, 0, 0, 3);
      await data.addCost(menu, 0.01, 0, 2);
    }
    expect((await db.costs.get(old))?.searches).toBeUndefined();
    expect((await db.costs.get(fresh))?.searches).toBe(5);
  });
});

describe('undoing', () => {
  it('brings back a deleted menu with everything in it', async () => {
    const menu = await newMenu();
    await data.addReadSet(menu, { menu: 'Menú 1', price: '18 €' });
    await read(menu, 'p1', { ...dish('Sopa'), menu: 'Menú 1', course: 1 });
    const [soup] = await data.menuDishes(menu);
    await data.setMainPhoto(soup!.id, await data.addPhoto(picture, true));
    const before = await Promise.all(db.tables.map((table) => table.toArray()));
    const undo = await data.deleteMenu(menu);
    expect(await db.menus.count()).toBe(0);
    await undo();
    await data.tidy();
    expect(await Promise.all(db.tables.map((table) => table.toArray()))).toEqual(before);
  });

  it('brings back a deleted dish', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('Sopa'));
    const [soup] = await data.menuDishes(menu);
    const undo = await data.deleteDish(soup!.id);
    expect(await data.menuDishes(menu)).toEqual([]);
    await undo();
    expect(await data.menuDishes(menu)).toEqual([soup]);
  });
});

describe('set menus', () => {
  it('keeps a dish of a set menu apart from the same dish with its own price', async () => {
    const menu = await newMenu();
    await data.addReadSet(menu, { menu: 'Menú del día', price: '14 €', includes: 'pan y vino' });
    await read(menu, 'p1', {
      ...dish('Sopa', null),
      menu: 'Menú del día',
      course: 1,
    });
    await read(menu, 'p1', dish('Sopa', '€6'));
    const [set] = await data.menuSets(menu);
    expect(set).toMatchObject({ price: '14 €', includes: 'pan y vino' });
    expect((await data.menuDishes(menu)).map(({ setId }) => setId)).toEqual([set!.id, '']);
  });
});

describe('reading a menu again', () => {
  it('leaves the heart with the right one of several set menus', async () => {
    const menu = await newMenu();
    const readAll = async () => {
      for (const name of ['Día', 'Finde'])
        await read(menu, 'p1', { ...dish('Flan', null), menu: name, course: 1 });
      await read(menu, 'p1', dish('Flan', '€4'));
    };
    await readAll();
    const [, weekend] = await data.menuDishes(menu);
    await data.saveDish(weekend!.id, true);
    await data.markOld(menu);
    // This time, the normal menu is read first.
    await read(menu, 'p1', dish('Flan', '€4'));
    await readAll();
    await data.finishOld(menu, true);
    const after = await data.menuDishes(menu);
    expect(after).toHaveLength(3);
    expect(after.find(({ saved }) => saved)?.setId).toBe(weekend!.setId);
  });

  it('keeps hearts and own photos, and drops what is no longer there', async () => {
    const menu = await newMenu();
    for (const name of ['Sopa', 'Error', 'Paella']) await read(menu, 'p1', dish(name));
    const [soup, , paella] = await data.menuDishes(menu);
    await data.saveDish(paella!.id, true);
    await data.setMainPhoto(soup!.id, await data.addPhoto(picture, true));
    await data.markOld(menu);
    await read(menu, 'p1', { ...dish('Sopa', '€7'), look: 'sopa de ajo' });
    await data.finishOld(menu, true);
    const after = await data.menuDishes(menu);
    expect(after.map(({ name }) => name).sort()).toEqual(['Paella', 'Sopa']);
    const again = after.find(({ id }) => id === soup!.id);
    expect(again).toMatchObject({ price: '€7', photoState: 'ready' });
    expect(again!.photoIds).toHaveLength(1);
  });
});

describe('a menu without suggested photos', () => {
  it('leaves new dishes alone, and searches once photos are wanted', async () => {
    const menu = await newMenu();
    await data.setPhotos(menu, false);
    await read(menu, 'p1', { ...dish('Sopa'), look: 'sopa' });
    await read(menu, 'p1', { ...dish('Agua'), kind: 'drink', look: null });
    const states = async () => (await data.menuDishes(menu)).map(({ photoState }) => photoState);
    expect(await states()).toEqual(['off', 'off']);
    await data.setPhotos(menu, true);
    expect(await states()).toEqual(['waiting', 'none']);
  });

  it('takes suggested photos away but keeps own ones', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('Mine'));
    await read(menu, 'p1', dish('Found'));
    const [mine, found] = await data.menuDishes(menu);
    await data.setMainPhoto(mine!.id, await data.addPhoto(picture, true));
    await data.setMainPhoto(found!.id, await data.addPhoto(picture, false, 'https://a.b/c'));
    await data.setPhotos(menu, false);
    expect((await data.menuDishes(menu)).map(({ photoIds }) => photoIds.length)).toEqual([1, 0]);
  });
});

describe('own sections', () => {
  it('forgets a deleted section on every dish, and can bring it back', async () => {
    const id = await data.addFavourite({ name: 'Ramen' });
    const group = await addGroup('Again');
    await setInGroup(id, group, true);
    const undo = await deleteGroup(group);
    expect((await db.dishes.get(id))!.groupIds).toEqual([]);
    await undo();
    expect((await db.dishes.get(id))!.groupIds).toEqual([group]);
  });
});

describe('small helpers', () => {
  it('allows only web links as recipes', () => {
    expect(safeLink('example.com/a')).toBe('https://example.com/a');
    expect(safeLink(' https://example.com ')).toBe('https://example.com/');
    expect(safeLink('')).toBe('');
    for (const bad of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      'data:text/html,x',
      'file:///c:/x',
      'nothing',
      'java\nscript:alert(1)',
    ])
      expect(safeLink(bad), bad).toBeNull();
  });

  it('compares names without accents, and in any alphabet', () => {
    expect(toKey('  Jalapeño & Té! ')).toBe('jalapeno te');
    expect(toKey('Борщ')).toBe('борщ');
    expect(toKey('ラーメン')).not.toBe('');
  });

  it('writes shouted names the normal way, and leaves the others alone', () => {
    expect(calmText('MELOSA DE BLACK ANGUS CON VERDURITAS')).toBe(
      'Melosa de black angus con verduritas',
    );
    expect(calmText('CRÊPES SALADAS')).toBe('Crêpes saladas');
    expect(calmText('4 QUESOS')).toBe('4 quesos');
    expect(calmText('Tartar COLETTE con pan')).toBe('Tartar COLETTE con pan');
    expect(calmText('COSTILLAS BBQ')).toBe('Costillas BBQ');
    expect(calmName('RESTAURANTE LA CASA')).toBe('Restaurante la Casa');
    expect(calmName('Bar iPepe')).toBe('Bar iPepe');
  });

  it('writes prices and amounts', () => {
    expect(priceLabel({ price: '€5', source: 'glovo' })).toBe('€5 on Glovo');
    expect(priceLabel({ price: '', source: 'glovo' })).toBe('');
    expect([count(1, 'dish'), count(2, 'dish'), count(2, 'menu')]).toEqual([
      '1 dish',
      '2 dishes',
      '2 menus',
    ]);
  });

  it('cuts long screenshots into overlapping pieces that cover everything', () => {
    expect(cutPoints(1080, 2400)).toHaveLength(1);
    const pieces = cutPoints(1080, 9000);
    expect(pieces[0]!.top).toBe(0);
    expect(pieces.at(-1)!.top + pieces.at(-1)!.height).toBe(9000);
    pieces
      .slice(1)
      .forEach(({ top }, i) => expect(top).toBeLessThan(pieces[i]!.top + pieces[i]!.height));
  });
});
