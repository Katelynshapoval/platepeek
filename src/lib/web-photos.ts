import type { FoundPhoto } from '../../shared/types';
import { db, type Dish } from '../data/db';
import { addCost, menuDishes } from '../data/menus';
import { problemOf, readMenu } from './api';
import { keepPhoto } from './photos';

const AT_ONCE = 3;

// Puts a photo first, but behind an own one. Nothing else about the dish changes.
const givePhoto = (dish: Dish, webPhoto: FoundPhoto, photoId: string) =>
  db.transaction('rw', db.dishes, db.photos, async () => {
    const entry = await db.dishes.get(dish.id);
    if (!entry || !(await db.photos.get(photoId))) return false;
    if (entry.dropped?.includes(webPhoto.url)) return false;
    const others = entry.photoIds.filter((id) => id !== photoId);
    const first = others[0] ? await db.photos.get(others[0]) : undefined;
    // What the person chose stays in front.
    const keepFirst = first && (first.own || first.id === entry.picked);
    const photoIds = keepFirst ? [first.id, photoId, ...others.slice(1)] : [photoId, ...others];
    await db.dishes.update(dish.id, { photoIds, webPhoto, photoState: 'ready' });
    return true;
  });

// The server takes this many names at once.
const MAX_DISHES = 300;

// Reads the menu on a website and gives its photos to the same dishes of a saved menu.
export async function takeWebsitePhotos(
  menuId: string,
  link: string,
  signal: AbortSignal,
  // Leaves out dishes that need no photo from there.
  wanted: (dish: Dish) => boolean = () => true,
) {
  const dishes = (await menuDishes(menuId)).filter(wanted).slice(0, MAX_DISHES);
  if (!dishes.length) return { used: 0 };
  const names = dishes.map(({ name }) => name);
  const waiting: { dish: Dish; photo: FoundPhoto }[] = [];
  try {
    for await (const event of readMenu({ link }, '', signal, names)) {
      const dish = event.type === 'photo' && dishes[event.dish];
      if (dish) waiting.push({ dish, photo: event.photo });
      // The website only lent its photos, so it does not count as a page of the menu.
      else if (event.type === 'done') await addCost(menuId, event.cost, 0);
      else if (event.type === 'problem' && !waiting.length) return { problem: event.code };
    }
  } catch (error) {
    signal.throwIfAborted();
    if (!waiting.length) return { problem: problemOf(error) };
  }

  let used = 0;
  // A few at a time, so a long menu does not block the phone.
  const work = async () => {
    for (let next = waiting.shift(); next && !signal.aborted; next = waiting.shift()) {
      try {
        if (await givePhoto(next.dish, next.photo, await keepPhoto(next.photo, 'website'))) used++;
      } catch {
        // A photo that cannot be copied leaves the dish as it was.
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return { used };
}
