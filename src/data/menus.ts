import type { GuestPhoto, Place, ReadDish, ReadSet } from '../../shared/types';
import { lookFor, searchKey, toKey } from '../lib/text';
import { db, type Dish, type Menu, type Photo, type SetMenu, type Source } from './db';
import { t } from '../lib/i18n';
import { wantsPhotos } from '../lib/photo-choice';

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
  description: '',
  ingredients: '',
  printed: true,
  kind: '',
  note: '',
  recipe: '',
  look: '',
  setId: '',
  course: 0,
  choose: false,
  groupIds: [],
  old: 0,
  saved: 0,
  own: 0,
  savedAt: 0,
  photoIds: [],
  photoState: 'waiting',
};

export type NewPage = { picture?: Blob; link?: string; continues: boolean };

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
    await db.menus.add({
      id,
      cafe: cafe.trim(),
      source,
      createdAt: Date.now(),
      food: '',
      foodByHand: false,
      town: '',
      noPhotos: !wantsPhotos(),
    });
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

// Notes what the AI found out about the café. What a person typed always wins.
export async function describeMenu(
  id: string,
  about: { name: string; town: string; food: string },
) {
  const menu = await db.menus.get(id);
  if (!menu) return;
  if (!menu.cafe && about.name) await renameMenu(id, about.name);
  const food = menu.foodByHand ? menu.food : menu.food || about.food;
  await db.menus.update(id, { food, town: menu.town || about.town });
}

// Changes what kind of food a menu is about. Found photos that may be wrong are searched again.
export async function setFood(id: string, typed: string) {
  const food = typed.trim();
  await db.transaction('rw', db.menus, db.dishes, db.photos, async () => {
    const menu = await db.menus.get(id);
    if (!menu || menu.food === food) return;
    await db.menus.update(id, { food, foodByHand: true });
    // Only capitals or accents changed, so the same photos would come back.
    if (toKey(menu.food) === toKey(food)) return;
    const own = new Set(await db.photos.filter((photo) => photo.own).primaryKeys());
    await db.dishes.where({ menuId: id }).modify((dish) => {
      if (dish.kind === 'drink') return;
      dish.look = lookFor(food, dish);
      dish.photoIds = dish.photoIds.filter((photo) => own.has(photo));
      dish.photoState = dish.photoIds.length ? 'ready' : menu.noPhotos ? 'off' : 'waiting';
    });
  });
  tidySoon();
}

// Switches the suggested photos of a menu on or off. Own photos always stay.
export async function setPhotos(id: string, wanted: boolean) {
  await db.transaction('rw', db.menus, db.dishes, db.photos, async () => {
    await db.menus.update(id, { noPhotos: !wanted });
    const own = new Set(await db.photos.filter((photo) => photo.own).primaryKeys());
    await db.dishes.where({ menuId: id }).modify((dish) => {
      if (wanted) {
        // Wine and water still get no search of their own.
        const search = dish.webPhoto || dish.look || dish.kind !== 'drink';
        if (dish.photoState === 'off') dish.photoState = search ? 'waiting' : 'none';
        return;
      }
      dish.photoIds = dish.photoIds.filter((photo) => own.has(photo));
      dish.photoState = dish.photoIds.length ? 'ready' : 'off';
    });
  });
  tidySoon();
}

// Remembers which café on Google Maps this is.
export const setPlace = (id: string, place: Place, photos: GuestPhoto[]) =>
  db.menus.update(id, { place: { ...place, photos } });

// The pages of a menu, in order.
export const menuPages = async (menuId: string) =>
  (await db.pages.where({ menuId }).toArray()).sort((a, b) => a.order - b.order);

// The dishes of a menu, in the printed order.
export const menuDishes = async (menuId: string) =>
  (await db.dishes.where({ menuId }).toArray()).sort((a, b) => a.order - b.order);

// The set menus of a menu, in the printed order.
export const menuSets = async (menuId: string) =>
  (await db.sets.where({ menuId }).toArray()).sort((a, b) => a.order - b.order);

// Adds a set menu, or fills in what a second page says about it.
export async function addReadSet(menuId: string, read: ReadSet) {
  return db.transaction('rw', db.menus, db.sets, async () => {
    if (!(await db.menus.get(menuId))) return '';
    const sets = await menuSets(menuId);
    const values = {
      price: read.price ?? '',
      includes: read.includes ?? '',
      notes: read.notes ?? '',
    };
    const known = sets.find((set) => toKey(set.name) === toKey(read.menu));
    if (known) {
      await db.sets.update(known.id, {
        price: values.price || known.price,
        includes: values.includes || known.includes,
        notes: values.notes || known.notes,
        old: 0,
      });
      return known.id;
    }
    return newSet(menuId, sets, { ...values, name: read.menu });
  });
}

type SetValues = Pick<SetMenu, 'name' | 'price' | 'includes' | 'notes'>;

async function newSet(menuId: string, sets: SetMenu[], values: SetValues) {
  const id = newId();
  const order = (sets.at(-1)?.order ?? -1) + 1;
  await db.sets.add({ ...values, id, menuId, order, picks: {}, old: 0 });
  return id;
}

// Adds an empty set menu by hand.
export const addSet = async (menuId: string) =>
  newSet(menuId, await menuSets(menuId), {
    name: t('Set menu'),
    price: '',
    includes: '',
    notes: '',
  });

export const editSet = (id: string, values: Partial<SetValues>) => db.sets.update(id, values);

// Picks a dish for one course, or takes the pick back.
export const pickDish = (dish: Dish) =>
  db.sets.where({ id: dish.setId }).modify((set) => {
    if (set.picks[dish.course] === dish.id) delete set.picks[dish.course];
    else set.picks[dish.course] = dish.id;
  });

// Changes whether guests pick one dish of a course or get all of them.
export const setChoose = (setId: string, menuId: string, course: number, choose: boolean) =>
  db.dishes
    .where({ menuId })
    .filter((dish) => dish.setId === setId && dish.course === course)
    .modify({ choose });

type FromPage = { menuId: string; pageId: string; continues: boolean };

// Adds a dish that was just read, unless the same one is already there.
export async function addReadDish({ menuId, pageId, continues }: FromPage, read: ReadDish) {
  await db.transaction('rw', db.menus, db.sets, db.dishes, db.photos, async () => {
    const menu = await db.menus.get(menuId);
    // The menu can be deleted while it is still being read.
    if (!menu) return;
    const all = await menuDishes(menuId);
    // While a menu is read again, dishes from the last time do not count yet.
    const dishes = all.filter((dish) => !dish.old);
    const last = dishes.at(-1);
    const isFirstOfPage = !dishes.some((dish) => dish.pageId === pageId);
    const key = toKey(read.name);
    const price = read.price ?? '';
    const setId = read.menu ? await addReadSet(menuId, { menu: read.menu }) : '';
    const course = setId ? (read.course ?? 1) : 0;
    // A piece of a long screenshot can start in the middle of a section.
    const carriesOn =
      last && last.setId === setId && (last.pageId === pageId || (isFirstOfPage && continues));
    // In a set menu, the courses already keep the dishes apart.
    const section = read.section || (carriesOn && !setId ? last.section : '');

    // Two sizes with two prices on one page are two dishes. The same dish on two pages is one.
    const same = dishes.find(
      (dish) =>
        dish.key === key &&
        dish.setId === setId &&
        dish.course === course &&
        (dish.price === price || !dish.price || !price) &&
        (dish.pageId !== pageId || dish.section === section),
    );
    if (same) {
      if (!same.price && price) await db.dishes.update(same.id, { price });
      return;
    }

    const words = {
      name: read.name,
      ingredients: read.ingredients.join(', '),
      printed: read.printed,
    };
    const values = {
      ...words,
      pageId,
      key,
      price,
      section,
      setId,
      course,
      choose: read.choose ?? false,
      description: read.description ?? '',
      kind: read.kind,
      order: Math.max(-1, ...all.map((dish) => dish.order)) + 1,
      // What a person said about the menu counts more than what the AI thinks.
      look:
        read.look === null ? '' : menu.foodByHand ? lookFor(menu.food, words) : (read.look ?? ''),
      ...(read.photo && { webPhoto: read.photo }),
    };
    // Wine and water get no search of their own, only when someone asks for a photo.
    const photoState = menu.noPhotos
      ? 'off'
      : read.look === null && !read.photo
        ? 'none'
        : 'waiting';

    // Read again: the dish keeps its heart, note and photos. Its name may have been too long before.
    const before = all.find(
      (dish) => dish.old && (dish.key === key || dish.key.startsWith(`${key} `)),
    );
    if (before) {
      const photos = (await db.photos.bulkGet(before.photoIds)).filter((photo) => !!photo);
      const keep =
        photos.some((photo) => photo.own) ||
        (photos.length > 0 && searchKey(before) === searchKey(values));
      await db.dishes.update(before.id, {
        ...values,
        old: 0,
        ...(!keep && { photoIds: [], photoState }),
      });
      return;
    }
    await db.dishes.add({
      ...EMPTY_DISH,
      ...values,
      id: newId(),
      menuId,
      cafe: menu.cafe,
      source: menu.source,
      photoState,
    });
  });
}

// Prepares a menu for reading it again. Dishes added by hand are left alone.
export async function markOld(menuId: string) {
  await db.transaction('rw', db.sets, db.dishes, db.pages, async () => {
    const isRead = (dish: Dish) => dish.pageId !== '';
    await db.dishes.where({ menuId }).filter(isRead).modify({ old: 1 });
    await db.sets.where({ menuId }).modify({ old: 1 });
    await db.pages.where({ menuId }).modify({ status: 'waiting', problem: undefined });
  });
}

// Ends reading again. Dishes that were not found again go, except those with a heart or a note.
export async function finishOld(menuId: string, complete: boolean) {
  await db.transaction('rw', db.sets, db.dishes, async () => {
    if (complete)
      await db.dishes
        .where({ menuId })
        .filter((dish) => dish.old === 1 && !dish.saved && !dish.note)
        .delete();
    await db.dishes.where({ menuId }).modify({ old: 0 });
    const used = new Set((await db.dishes.where({ menuId }).toArray()).map(({ setId }) => setId));
    await db.sets
      .where({ menuId })
      .filter((set) => set.old === 1 && !used.has(set.id))
      .delete();
    await db.sets.where({ menuId }).modify({ old: 0 });
  });
}

// Adds up what reading a menu has cost. The entry stays when the menu is deleted.
export async function addCost(menuId: string, cost: number, pages = 1) {
  await db.transaction('rw', db.menus, db.costs, async () => {
    const before = await db.costs.get(menuId);
    const menu = await db.menus.get(menuId);
    await db.costs.put({
      menuId,
      cafe: menu?.cafe ?? before?.cafe ?? '',
      at: before?.at ?? Date.now(),
      pages: (before?.pages ?? 0) + pages,
      cost: (before?.cost ?? 0) + cost,
    });
  });
}

// Gives a dish a heart or takes it away.
export async function saveDish(id: string, saved: boolean, savedAt = Date.now()) {
  await db.dishes.update(id, { saved: saved ? 1 : 0, savedAt: saved ? savedAt : 0 });
}

type DishChanges = Partial<
  Pick<
    Dish,
    | 'name'
    | 'price'
    | 'section'
    | 'description'
    | 'ingredients'
    | 'kind'
    | 'cafe'
    | 'recipe'
    | 'note'
    | 'printed'
    | 'setId'
    | 'course'
    | 'choose'
  >
>;

// Changes what is written about a dish. A new name also means new photos have to be found.
export async function editDish(id: string, changes: DishChanges) {
  const dish = await db.dishes.get(id);
  if (!dish) return;
  const key = toKey(changes.name ?? dish.name);
  const renamed = key !== dish.key;
  const menu = renamed && dish.menuId ? await db.menus.get(dish.menuId) : undefined;
  const needsPhoto = renamed && !dish.photoIds.length && !dish.own && dish.photoState !== 'off';
  await db.dishes.update(id, {
    ...changes,
    key,
    ...(renamed && { look: lookFor(menu?.food ?? '', { ...dish, ...changes }) }),
    ...(needsPhoto && { photoState: 'waiting' }),
  });
}

// Adds a dish that the AI missed.
export async function addDish(menu: Menu, values: DishChanges & Pick<Dish, 'name'>) {
  const dishes = await menuDishes(menu.id);
  const dish = { ...EMPTY_DISH, ...values };
  const id = newId();
  await db.dishes.add({
    ...dish,
    id,
    menuId: menu.id,
    cafe: menu.cafe,
    source: menu.source,
    key: toKey(dish.name),
    look: lookFor(menu.food, dish),
    photoState: menu.noPhotos ? 'off' : 'waiting',
    order: (dishes.at(-1)?.order ?? -1) + 1,
  });
  return id;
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
export async function addPhoto(
  picture: Blob,
  own: boolean,
  url = '',
  source: Pick<Photo, 'from' | 'site'> = {},
) {
  const id = newId();
  await db.photos.add({ id, picture, own, url, ...source });
  return id;
}

// Puts one photo first, where the lists show it.
export async function setMainPhoto(dishId: string, photoId: string) {
  await db.dishes.where({ id: dishId }).modify((dish) => {
    dish.photoIds = [photoId, ...dish.photoIds.filter((id) => id !== photoId)];
    dish.photoState = 'ready';
  });
}

// Takes one photo away from a dish.
export async function removePhoto(dishId: string, photoId: string) {
  const dish = await db.dishes.get(dishId);
  if (!dish) return () => {};
  const photoIds = dish.photoIds.filter((id) => id !== photoId);
  await db.dishes.update(dishId, { photoIds, photoState: photoIds.length ? 'ready' : 'none' });
  tidySoon();
  return () => db.dishes.update(dishId, { photoIds: dish.photoIds, photoState: dish.photoState });
}

// Everything below gives back a function that undoes it.

export async function deleteDish(id: string) {
  const dish = await db.dishes.get(id);
  await db.dishes.delete(id);
  tidySoon();
  return async () => void (dish && (await db.dishes.put(dish)));
}

// Deletes a menu. Saved dishes stay in Favourites with their notes.
export async function deleteMenu(id: string) {
  const tables = [db.menus, db.pages, db.sets, db.dishes];
  const before = await db.transaction('rw', tables, async () => {
    const saved = {
      menu: await db.menus.get(id),
      pages: await db.pages.where({ menuId: id }).toArray(),
      sets: await db.sets.where({ menuId: id }).toArray(),
      dishes: await db.dishes.where({ menuId: id }).toArray(),
    };
    await db.dishes
      .where({ menuId: id })
      .filter((dish) => !dish.saved)
      .delete();
    await db.dishes.where({ menuId: id }).modify({ menuId: '', pageId: '', setId: '' });
    await db.pages.where({ menuId: id }).delete();
    await db.sets.where({ menuId: id }).delete();
    await db.menus.delete(id);
    return saved;
  });
  tidySoon();
  return () =>
    db.transaction('rw', tables, async () => {
      if (before.menu) await db.menus.put(before.menu);
      await db.pages.bulkPut(before.pages);
      await db.sets.bulkPut(before.sets);
      await db.dishes.bulkPut(before.dishes);
    });
}

// Deletes one page with the dishes that were read from it. Dishes with a heart stay.
export async function deletePage(id: string) {
  const before = await db.transaction('rw', db.pages, db.dishes, async () => {
    const page = await db.pages.get(id);
    if (!page) return null;
    const lost = await db.dishes
      .where({ menuId: page.menuId })
      .filter((dish) => dish.pageId === id && !dish.saved)
      .toArray();
    await db.dishes.bulkDelete(lost.map((dish) => dish.id));
    await db.pages.delete(id);
    return { page, lost };
  });
  tidySoon();
  return async () => {
    if (!before) return;
    await db.pages.put(before.page);
    await db.dishes.bulkPut(before.lost);
  };
}

// Deletes a set menu with its dishes. Dishes with a heart move to the normal menu.
export async function deleteSet(id: string) {
  const before = await db.transaction('rw', db.sets, db.dishes, async () => {
    const set = await db.sets.get(id);
    if (!set) return null;
    const mine = () => db.dishes.where({ menuId: set.menuId }).filter((dish) => dish.setId === id);
    const dishes = await mine().toArray();
    await db.dishes.bulkDelete(dishes.filter((dish) => !dish.saved).map((dish) => dish.id));
    await mine().modify({ setId: '', course: 0, choose: false });
    await db.sets.delete(id);
    return { set, dishes };
  });
  tidySoon();
  return async () => {
    if (!before) return;
    await db.sets.put(before.set);
    await db.dishes.bulkPut(before.dishes);
  };
}

// Waits until nothing can be undone any more, and then cleans up.
let tidyTimer: ReturnType<typeof setTimeout> | undefined;
const UNDO_TIME = 10_000;
export function tidySoon() {
  clearTimeout(tidyTimer);
  tidyTimer = setTimeout(() => void tidy().catch(console.error), UNDO_TIME);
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
