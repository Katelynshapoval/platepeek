import { useSyncExternalStore } from 'react';
import type { Place } from '../../shared/types';
import { db, type Dish, type Menu } from '../data/db';
import { addCost, menuDishes, setPlace } from '../data/menus';
import { findPlaces, getGuestReviews } from './api';
import { findGuestMatches, giveGuestMatches, hasBetterPhoto } from './guests';
import { t } from './i18n';
import { releasePhotos } from './photos';
import { count, safeLink } from './text';
import { toast } from './toast';
import { takeWebsitePhotos } from './web-photos';

const MAPS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google|(www\.|maps\.)?google\.[a-z.]+)$/;

// A social network shows no menu that could be read.
export const isSocial = (link: string) => /instagram|facebook|tiktok|linktr/i.test(link);

export const isMapsLink = (link: string) => URL.canParse(link) && MAPS.test(new URL(link).hostname);

// Takes the link out of a pasted text. The Maps app puts the name of the café in front of it.
export const linkIn = (text: string) => safeLink(/https?:\/\/\S+/i.exec(text)?.[0] ?? text);

// Goes on with the next place if this one fails, unless the phone is offline.
async function attempt(work: () => Promise<number>) {
  try {
    return await work();
  } catch (error) {
    if (!navigator.onLine) throw error;
    console.error(error);
    return 0;
  }
}

type SavedPlace = NonNullable<Menu['place']>;

export type Step = 'website' | 'reviews' | 'guests';
type Result = Record<'website' | 'guests' | 'reviews', number> & { failed?: boolean };
type Options = {
  // Which dishes need something. Without it, all of them.
  wanted?: (dish: Dish) => boolean;
  // Fetches the reviews again, although they are already on the phone.
  fresh?: boolean;
  onStep?: (step: Step) => void;
};

const nothing = (): Result => ({ website: 0, guests: 0, reviews: 0 });

// Takes photos of the dishes from the café's website, for those without a better one.
const fromWebsite = (menuId: string, link: string, wanted = (_dish: Dish) => true) =>
  attempt(async () => {
    const dishes = (await menuDishes(menuId)).filter(wanted);
    const better = await Promise.all(dishes.map(hasBetterPhoto));
    const open = new Set(dishes.filter((_, index) => !better[index]).map(({ id }) => id));
    const { signal } = new AbortController();
    const result = await takeWebsitePhotos(menuId, link, signal, ({ id }) => open.has(id));
    return result.used ?? 0;
  });

// Reviews are fetched again after this time, because every page of them costs a search.
const FRESH = 60 * 86_400_000;
const isFresh = (place?: Partial<SavedPlace>) =>
  !!place?.reviews?.length && Date.now() - (place.at ?? 0) < FRESH;

// Takes photos and reviews of guests for the dishes they are about.
async function fromGuests(menuId: string, place: Place, { wanted, fresh, onStep }: Options) {
  const before = await db.menus.get(menuId);
  // The first time, every dish can get reviews. After that, only new dishes are still open.
  const isKnown = !fresh && before?.place?.id === place.id && isFresh(place);
  const all = await menuDishes(menuId);
  const dishes = isKnown && wanted ? all.filter(wanted) : all;
  if (!dishes.length) return { photos: 0, reviews: 0 };
  onStep?.('reviews');
  let saved: SavedPlace;
  if (!fresh && isFresh(place)) saved = place as SavedPlace;
  else {
    const { id, name, address, website } = place;
    const { photos, reviews = [], searches = 0 } = await getGuestReviews(id);
    if (searches) await addCost(menuId, 0, 0, searches);
    saved = { id, name, address, website, photos, reviews, at: Date.now() };
  }
  await setPlace(menuId, saved);
  onStep?.('guests');
  const found = await findGuestMatches(dishes, saved.photos, saved.reviews ?? []);
  // What the photos show is kept, so new dishes can be matched almost for free.
  await setPlace(menuId, { ...saved, photos: found.photos });
  if (found.cost) await addCost(menuId, found.cost, 0);
  return giveGuestMatches(dishes, found);
}

// Takes what a café on Google Maps offers: the photos on its own website first, then its guests.
export async function takePlacePhotos(menuId: string, place: Place, options: Options = {}) {
  const result = nothing();
  if (place.website && !isSocial(place.website)) {
    options.onStep?.('website');
    result.website = await fromWebsite(menuId, place.website, options.wanted);
  }
  try {
    const { photos, reviews } = await fromGuests(menuId, place, options);
    Object.assign(result, { guests: photos, reviews });
  } catch (error) {
    // What the website gave is still a good result.
    if (!result.website) throw error;
    console.error(error);
  }
  return result;
}

// The café behind a link, if it is already on the phone. Another menu can have the same one.
async function savedPlace(menu: Menu, link: string) {
  if (menu.place && (!menu.cafeLink || menu.cafeLink === link)) return menu.place;
  const same = await db.menus
    .filter(({ cafeLink, place }) => cafeLink === link && isFresh(place))
    .first();
  return same?.place;
}

// Asks Google Maps for the café, and notes for the menu what that used up.
export async function searchPlaces(menuId: string, link: string) {
  const { places, searches = 0 } = await findPlaces(link);
  if (searches) await addCost(menuId, 0, 0, searches);
  return places;
}

// Dishes that still need a photo.
const wanted = ({ photoState }: Dish) => photoState !== 'ready' && photoState !== 'off';

// Looks where the person said, which is either the café on Google Maps or a website.
async function look(menu: Menu, onStep: (step: Step) => void): Promise<Result> {
  const { id, photoLink = '' } = menu;
  if (!isMapsLink(photoLink)) {
    onStep('website');
    return { ...nothing(), website: await fromWebsite(id, photoLink, wanted) };
  }
  const result = nothing();
  try {
    const place = (await savedPlace(menu, photoLink)) ?? (await searchPlaces(id, photoLink))[0];
    if (place) Object.assign(result, await takePlacePhotos(id, place, { wanted, onStep }));
  } catch (error) {
    if (!navigator.onLine) throw error;
    console.error(error);
    // For example when the AI limit of the day is used up. That is not the same as finding nothing.
    result.failed = true;
  }
  return result;
}

// Says in one line what was found, or nothing if there was nothing.
export function foundText({ website, guests, reviews }: Result) {
  const list = [
    website > 0 && t('{n} from their website', { n: website }),
    guests > 0 && t('{n} from Google reviews', { n: guests }),
  ].filter(Boolean);
  const photos = list.length ? t('Photos: {list}', { list: list.join(', ') }) : '';
  const opinions = reviews > 0 ? t('Reviews on {dishes}', { dishes: count(reviews, 'dish') }) : '';
  return [photos, opinions].filter(Boolean).join('. ');
}

// What is going on for each menu, so its page can say so.
const running = new Map<string, Step | 'start'>();
const listeners = new Set<() => void>();
function setStep(menuId: string, step: Step | 'start' | null) {
  if (step) running.set(menuId, step);
  else running.delete(menuId);
  listeners.forEach((update) => update());
}
function listen(update: () => void) {
  listeners.add(update);
  return () => void listeners.delete(update);
}
export const useCafeStep = (menuId: string) =>
  useSyncExternalStore(listen, () => running.get(menuId));

// Finds the café's own photos for a new menu. Only after that, the online search does the rest.
export async function findCafePhotos(menu: Menu) {
  if (!menu.photoLink || running.has(menu.id)) return;
  setStep(menu.id, 'start');
  try {
    // Every dish may have its photo already, and then there is nothing to say either.
    const isNew = isMapsLink(menu.photoLink) && !menu.place;
    const open = isNew || (await menuDishes(menu.id)).some(wanted);
    const result = open ? await look(menu, (step) => setStep(menu.id, step)) : nothing();
    if (!navigator.onLine) return;
    // The link stays with the menu for later, and only the search itself is over.
    await db.menus.update(menu.id, { photoLink: '', cafeLink: menu.photoLink });
    if (open)
      toast(
        foundText(result) ||
          (result.failed
            ? t('I couldn’t look there just now, so I’m searching online.')
            : t('No photos of these dishes there, so I’m searching online.')),
      );
    releasePhotos(menu.id);
  } catch (error) {
    // Offline: the link stays, and the menu tries again once there is a connection.
    console.error(error);
  } finally {
    setStep(menu.id, null);
  }
}
