import type { ReadDish } from '../../shared/types';
import { toKey } from '../lib/text';
import { db, type Dish, type Source } from './db';

const newId = () => crypto.randomUUID();

// A new dish starts with these values.
const EMPTY_DISH: Omit<Dish, 'id'> = {
  menuId: '',
  pageId: '',
  cafe: '',
  source: 'photo',
  order: 0,
  name: '',
  key: '',
  price: '',
  section: '',
  ingredients: '',
  printed: true,
  kind: '',
  note: '',
  recipe: '',
  saved: 0,
  own: 0,
  savedAt: 0,
  photoIds: [],
  photoState: 'waiting',
};

export type NewPage = { picture: Blob; continues: boolean };

// Saves the pictures first, so reading can be repeated without taking them again.
export async function addPages(menuId: string, pages: NewPage[]) {
  const last = (await menuPages(menuId)).at(-1);
  const first = (last?.order ?? -1) + 1;
  await db.pages.bulkAdd(
    pages.map((page, index) => ({
      ...page,
      id: newId(),
      menuId,
      order: first + index,
      status: 'waiting' as const,
    })),
  );
}

// Saves a menu and its pictures together, or nothing at all.
export async function createMenu(source: Source, cafe: string, pages: NewPage[]) {
  const id = newId();
  await db.transaction('rw', db.menus, db.pages, async () => {
    await db.menus.add({ id, cafe: cafe.trim(), source, createdAt: Date.now() });
    await addPages(id, pages);
  });
  return id;
}

// Dishes and costs keep their own copy of the name, so all of them change.
export async function renameMenu(id: string, cafe: string) {
  await db.transaction('rw', db.menus, db.dishes, db.costs, async () => {
    await db.menus.update(id, { cafe });
    await db.dishes.where({ menuId: id }).modify({ cafe });
    await db.costs.update(id, { cafe });
  });
}

// The pages of a menu, in order.
export const menuPages = async (menuId: string) =>
  (await db.pages.where({ menuId }).toArray()).sort((a, b) => a.order - b.order);

// The dishes of a menu, in the printed order.
export const menuDishes = async (menuId: string) =>
  (await db.dishes.where({ menuId }).toArray()).sort((a, b) => a.order - b.order);

type FromPage = { menuId: string; pageId: string; continues: boolean };

// Adds a dish that was just read, unless the same one is already there.
export async function addReadDish({ menuId, pageId, continues }: FromPage, read: ReadDish) {
  await db.transaction('rw', db.menus, db.dishes, async () => {
    const menu = await db.menus.get(menuId);
    // The menu can be deleted while it is still being read.
    if (!menu) return;
    const dishes = await menuDishes(menuId);
    const last = dishes.at(-1);
    const isFirstOfPage = !dishes.some((dish) => dish.pageId === pageId);
    const key = toKey(read.name);
    const price = read.price ?? '';
    // A piece of a long screenshot can start in the middle of a section.
    const carriesOn = last && (last.pageId === pageId || (isFirstOfPage && continues));
    const section = read.section || (carriesOn ? last.section : '');

    // Two sizes with two prices on one page are two dishes. The same dish on two pages is one.
    const same = dishes.find(
      (dish) =>
        dish.key === key &&
        (dish.price === price || !dish.price || !price) &&
        (dish.pageId !== pageId || dish.section === section),
    );
    if (same) {
      if (!same.price && price) await db.dishes.update(same.id, { price });
      return;
    }
    await db.dishes.add({
      ...EMPTY_DISH,
      id: newId(),
      menuId,
      pageId,
      cafe: menu.cafe,
      source: menu.source,
      order: (last?.order ?? -1) + 1,
      name: read.name,
      key,
      price,
      section,
      ingredients: read.ingredients.join(', '),
      printed: read.printed,
      kind: read.kind,
    });
  });
}

// Adds up what reading a menu has cost. The entry stays when the menu is deleted.
export async function addCost(menuId: string, cost: number) {
  await db.transaction('rw', db.menus, db.costs, async () => {
    const before = await db.costs.get(menuId);
    const menu = await db.menus.get(menuId);
    await db.costs.put({
      menuId,
      cafe: menu?.cafe ?? before?.cafe ?? '',
      at: before?.at ?? Date.now(),
      pages: (before?.pages ?? 0) + 1,
      cost: (before?.cost ?? 0) + cost,
    });
  });
}

// Gives a dish a heart or takes it away.
export async function saveDish(id: string, saved: boolean, savedAt = Date.now()) {
  await db.dishes.update(id, { saved: saved ? 1 : 0, savedAt: saved ? savedAt : 0 });
}

type DishChanges = Partial<
  Pick<Dish, 'name' | 'price' | 'ingredients' | 'kind' | 'cafe' | 'recipe' | 'note' | 'printed'>
>;

// Changes what is written about a dish. A new name also means new photos have to be found.
export async function editDish(id: string, changes: DishChanges) {
  const dish = await db.dishes.get(id);
  if (!dish) return;
  const key = toKey(changes.name ?? dish.name);
  const needsPhoto = key !== dish.key && !dish.photoIds.length && !dish.own;
  await db.dishes.update(id, { ...changes, key, ...(needsPhoto && { photoState: 'waiting' }) });
}

type NewDish = DishChanges & Pick<Dish, 'name'> & Partial<Pick<Dish, 'own' | 'photoIds'>>;

// Adds a typed dish or an own meal straight to Favourites.
export async function addFavourite(dish: NewDish) {
  const id = newId();
  await db.dishes.add({
    ...EMPTY_DISH,
    ...dish,
    id,
    key: toKey(dish.name),
    saved: 1,
    savedAt: Date.now(),
    photoState: dish.photoIds?.length ? 'ready' : dish.own ? 'none' : 'waiting',
  });
  return id;
}

// Saves a photo. The address shows later whether it was already copied.
export async function addPhoto(picture: Blob, own: boolean, url = '') {
  const id = newId();
  await db.photos.add({ id, picture, own, url });
  return id;
}

// Puts one photo first, where the lists show it.
export async function setMainPhoto(dishId: string, photoId: string) {
  await db.dishes.where({ id: dishId }).modify((dish) => {
    dish.photoIds = [photoId, ...dish.photoIds.filter((id) => id !== photoId)];
    dish.photoState = 'ready';
  });
}

// Deletes a dish, and its photos if nothing else uses them.
export async function deleteDish(id: string) {
  await db.dishes.delete(id);
  await tidy();
}

// Deletes a menu. Saved dishes stay in Favourites with their notes.
export async function deleteMenu(id: string) {
  await db.transaction('rw', db.menus, db.pages, db.dishes, async () => {
    await db.dishes
      .where({ menuId: id })
      .filter((dish) => !dish.saved)
      .delete();
    await db.dishes.where({ menuId: id }).modify({ menuId: '', pageId: '' });
    await db.pages.where({ menuId: id }).delete();
    await db.menus.delete(id);
  });
  await tidy();
}

// Removes what nothing uses any more: dishes no longer saved, and photos without a dish.
export async function tidy() {
  await db.transaction('rw', db.dishes, db.photos, async () => {
    await db.dishes
      .where({ menuId: '' })
      .filter((dish) => !dish.saved && !dish.own)
      .delete();
    const used = new Set((await db.dishes.toArray()).flatMap((dish) => dish.photoIds));
    const all = await db.photos.toCollection().primaryKeys();
    await db.photos.bulkDelete(all.filter((id) => !used.has(id)));
  });
}
