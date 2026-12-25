import { db, type Dish, type PageProblem, type Photo } from '../data/db';
import { addPhoto, menuDishes, setMainPhoto } from '../data/menus';
import type { FoundPhoto, GuestMatch, GuestPhoto } from '../../shared/types';
import { copyPhoto, findPhotos, problemOf } from './api';
import { preparePhoto } from './image';
import { searchKey, toKey } from './text';

// Limits that keep searches few and the phone fast.
const PHOTOS_PER_DISH = 3;
const AT_ONCE = 3;
const PAUSE = 60_000;

// Dishes in the queue, so none is asked for twice.
const queued = new Set<string>();
const jobs: (() => Promise<void>)[] = [];
let active = 0;
let pausedUntil = 0;

// Runs a few jobs at a time, so a long menu does not block the phone.
async function runJobs() {
  if (active >= AT_ONCE) return;
  const job = jobs.shift();
  if (!job) return;
  active++;
  try {
    await job();
  } catch (error) {
    console.error('A photo could not be saved', error);
  } finally {
    active--;
    void runJobs();
  }
}

function addJob(job: () => Promise<void>) {
  jobs.push(job);
  void runJobs();
}

// Gives the photo addresses for a dish. Only words never searched before cost a search.
export async function photosFor(dish: Pick<Dish, 'name' | 'look' | 'kind'>) {
  const key = searchKey(dish);
  const known = await db.searches.get(key);
  if (known) return known.photos;
  const photos = await findPhotos(dish.look || dish.name, dish.kind === 'drink', !!dish.look);
  await db.searches.put({ key, photos });
  return photos;
}

// Copies a found photo to the phone, or uses the copy that is already there.
export async function keepPhoto(found: FoundPhoto, from: NonNullable<Photo['from']>) {
  const known = await db.photos.where({ url: found.url }).first();
  if (known) {
    // The café itself or its guest says more than a search that found the same photo.
    if (from !== 'search' && known.from !== from)
      await db.photos.update(known.id, { from, site: found.site });
    return known.id;
  }
  const picture = await preparePhoto(await copyPhoto(found));
  return addPhoto(picture, false, found.url, { from, site: found.site });
}

// Gives a dish one more photo. Returns false if the photo is no longer there.
const attachPhoto = (dishId: string, photoId: string) =>
  db.transaction('rw', db.dishes, db.photos, async () => {
    if (!(await db.photos.get(photoId))) return false;
    await db.dishes.where({ id: dishId }).modify((dish) => {
      if (dish.photoState === 'off') return;
      if (!dish.photoIds.includes(photoId)) dish.photoIds.push(photoId);
      dish.photoState = 'ready';
    });
    return true;
  });

// Copies photos one by one until the dish has enough. Broken ones are skipped.
async function fill(
  dishId: string,
  found: FoundPhoto[],
  from: 'search' | 'website',
  wanted: number,
) {
  for (const [index, photo] of found.entries()) {
    const dish = await db.dishes.get(dishId);
    // The photos can be switched off while they are still being copied.
    if (!dish || dish.photoState === 'off') return;
    if (dish.photoIds.length >= wanted) {
      // The other photos wait until every dish on screen has its first one.
      if (wanted < PHOTOS_PER_DISH)
        addJob(() => fill(dishId, found.slice(index), from, PHOTOS_PER_DISH));
      return;
    }
    try {
      // A clean-up at the same moment can remove a new photo before the dish uses it.
      const added = await attachPhoto(dishId, await keepPhoto(photo, from));
      if (!added) await attachPhoto(dishId, await keepPhoto(photo, from));
    } catch {
      continue;
    }
  }
}

// Dishes that wait until the café's own photos were looked for.
const held = new Map<string, Set<string>>();

// Lets the online search start for the dishes of a menu that are still without a photo.
export function releasePhotos(menuId: string) {
  held.get(menuId)?.forEach(wantPhotos);
  held.delete(menuId);
}

// Finds photos for one dish and notes how it went.
async function loadPhotos(dishId: string) {
  const dish = await db.dishes.get(dishId);
  if (!dish || dish.photoState !== 'waiting') return;
  if (dish.menuId && (await db.menus.get(dish.menuId))?.photoLink) {
    held.set(dish.menuId, (held.get(dish.menuId) ?? new Set()).add(dishId));
    return;
  }
  try {
    // The café's own photo is better than any search, and free.
    if (dish.webPhoto) await fill(dishId, [dish.webPhoto], 'website', 1);
    if ((await db.dishes.get(dishId))?.photoIds.length) return;
    if (Date.now() < pausedUntil) throw new Error('Paused');
    await fill(dishId, await photosFor(dish), 'search', 1);
    const after = await db.dishes.get(dishId);
    if (after?.photoState === 'waiting') await db.dishes.update(dishId, { photoState: 'none' });
  } catch (error) {
    const problem: PageProblem = problemOf(error);
    // Without searches or access, asking for every other dish would fail too.
    if (problem === 'searches' || problem === 'no-access') pausedUntil = Date.now() + PAUSE;
    await db.dishes
      .where({ id: dishId })
      .filter(({ photoState }) => photoState === 'waiting')
      .modify({ photoState: 'failed' });
  }
}

// Called for each dish that comes into view.
export function wantPhotos(dishId: string) {
  if (queued.has(dishId)) return;
  queued.add(dishId);
  addJob(() => loadPhotos(dishId).finally(() => queued.delete(dishId)));
}

// Gives dishes whose search failed another chance.
export async function retryFailedPhotos() {
  pausedUntil = 0;
  await db.dishes.filter((dish) => dish.photoState === 'failed').modify({ photoState: 'waiting' });
}

// Saves an own photo and shows it first.
export async function addOwnPhoto(dishId: string, file: Blob) {
  await setMainPhoto(dishId, await addPhoto(await preparePhoto(file), true));
}

// Searches with other words, and uses them for this dish from now on.
export async function searchAgain(dishId: string, words: string) {
  await db.dishes.update(dishId, { look: words.trim().slice(0, 120) });
}

// True if all words of the dish stand together in the text.
const mentions = (text: string, key: string) =>
  key.length > 2 && ` ${toKey(text)} `.includes(` ${key} `);

// Sorts guest photos for one dish. Those whose caption or review names the dish come first.
export function sortGuestPhotos(photos: GuestPhoto[], key: string) {
  const points = ({ caption, text }: GuestPhoto) =>
    mentions(caption, key) ? 2 : mentions(text, key) ? 1 : 0;
  return photos
    .map((guest) => ({ guest, points: points(guest) }))
    .sort((a, b) => b.points - a.points);
}

// A photo from the café itself, or an own one, is better than one from a guest.
async function hasBetterPhoto({ photoIds: [first] }: Dish) {
  const photo = first ? await db.photos.get(first) : undefined;
  return !!photo && (photo.own || photo.from === 'website');
}

// The dishes that a photo from a guest could still improve.
export async function dishesForGuests(menuId: string) {
  const dishes = await menuDishes(menuId);
  const better = await Promise.all(dishes.map(hasBetterPhoto));
  return dishes.filter((dish, index) => !better[index] && dish.photoState !== 'off');
}

// Gives dishes the photos guests took of them. The AI matched the captions already. Apart from
// that, only the same words, or a review with a single photo, are clear enough.
export async function giveGuestPhotos(dishes: Dish[], photos: GuestPhoto[], matches: GuestMatch[]) {
  const alone = (guest: GuestPhoto) =>
    guest.text !== '' && photos.filter(({ text }) => text === guest.text).length === 1;
  let used = 0;
  for (const [index, dish] of dishes.entries()) {
    const matched = matches.find((match) => match.dish === index);
    const match =
      (matched && photos[matched.photo]) ??
      photos.find(({ caption }) => mentions(caption, dish.key)) ??
      photos.find((guest) => alone(guest) && mentions(guest.text, dish.key));
    if (!match) continue;
    try {
      await setMainPhoto(dish.id, await keepPhoto(match.photo, 'review'));
      used++;
    } catch {
      continue;
    }
  }
  return used;
}
