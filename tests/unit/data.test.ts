import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ReadDish } from '../../shared/types';
import { db } from '../../src/data/db';
import * as data from '../../src/data/menus';
import { cutPoints } from '../../src/lib/image';
import { count, priceLabel, safeLink, toKey } from '../../src/lib/text';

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
  await Promise.all(db.tables.map((table) => table.clear()));
});

const newMenu = () => data.createMenu('photo', 'Marlow', [{ picture, continues: false }]);
const read = (menuId: string, pageId: string, value: ReadDish, continues = false) =>
  data.addReadDish({ menuId, pageId, continues }, value);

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
  it('keeps saved dishes with their notes and photos, and removes the rest', async () => {
    const menu = await newMenu();
    await read(menu, 'p1', dish('Kept'));
    await read(menu, 'p1', dish('Lost'));
    const [kept, lost] = await data.menuDishes(menu);
    await data.setMainPhoto(kept!.id, await data.addPhoto(picture, true));
    await data.setMainPhoto(lost!.id, await data.addPhoto(picture, true));
    await data.saveDish(kept!.id, true);
    await data.editDish(kept!.id, { note: 'Fluffy' });
    await data.deleteMenu(menu);
    expect(await db.dishes.toArray()).toMatchObject([{ name: 'Kept', note: 'Fluffy', menuId: '' }]);
    expect(await db.photos.count()).toBe(1);
    expect(await db.pages.count()).toBe(0);
  });

  it('cleans up a typed dish after its heart is taken away, but never an own meal', async () => {
    const typed = await data.addFavourite({ name: 'Ramen' });
    await data.addFavourite({ name: 'Pancakes', own: 1 });
    await data.saveDish(typed, false);
    await data.tidy();
    expect((await db.dishes.toArray()).map(({ name }) => name)).toEqual(['Pancakes']);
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
