import type { Place } from '../../shared/types';
import { db, type Menu } from '../data/db';
import { addCost, setPlace } from '../data/menus';
import { findPlaces, getGuestPhotos } from './api';
import { t } from './i18n';
import { dishesForGuests, giveGuestPhotos, releasePhotos } from './photos';
import { safeLink } from './text';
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

// The server takes this many names at once.
const MAX_DISHES = 300;

// Takes photos of the dishes from the café's website.
const fromWebsite = (menuId: string, link: string) =>
  attempt(async () => {
    const result = await takeWebsitePhotos(menuId, link, new AbortController().signal);
    return result.used ?? 0;
  });

// Takes photos that guests added to their reviews, for the dishes that need one.
async function fromGuests(menuId: string, place: Place) {
  const dishes = (await dishesForGuests(menuId)).slice(0, MAX_DISHES);
  // Reviews cost searches, so they are only read if something is still missing.
  if (!dishes.length) return 0;
  const names = dishes.map(({ name }) => name);
  const { photos, matches = [], cost = 0 } = await getGuestPhotos(place.id, names);
  await setPlace(menuId, place, photos);
  if (cost) await addCost(menuId, cost, 0);
  return giveGuestPhotos(dishes, photos, matches);
}

export type Step = 'website' | 'guests';
type Result = Record<Step, number>;

// Takes the photos of a café on Google Maps: its own website first, then its guests.
export async function takePlacePhotos(menuId: string, place: Place, onStep?: (step: Step) => void) {
  const result: Result = { website: 0, guests: 0 };
  if (place.website && !isSocial(place.website)) {
    onStep?.('website');
    result.website = await fromWebsite(menuId, place.website);
  }
  onStep?.('guests');
  try {
    result.guests = await fromGuests(menuId, place);
  } catch (error) {
    // What the website gave is still a good result.
    if (!result.website) throw error;
    console.error(error);
  }
  return result;
}

// Looks where the person said, which is either the café on Google Maps or a website.
async function look({ id, photoLink = '' }: Menu): Promise<Result> {
  if (!isMapsLink(photoLink)) return { website: await fromWebsite(id, photoLink), guests: 0 };
  const result: Result = { website: 0, guests: 0 };
  await attempt(async () => {
    const [place] = await findPlaces(photoLink);
    if (place) Object.assign(result, await takePlacePhotos(id, place));
    return 0;
  });
  return result;
}

// Says in one line where photos were found, or nothing if there were none.
export function foundText({ website, guests }: Result) {
  const list = [
    website > 0 && t('{n} from their website', { n: website }),
    guests > 0 && t('{n} from Google reviews', { n: guests }),
  ].filter(Boolean);
  return list.length ? t('Photos: {list}', { list: list.join(', ') }) : '';
}

const running = new Set<string>();

// Finds the café's own photos for a new menu. Only after that, the online search does the rest.
export async function findCafePhotos(menu: Menu) {
  if (!menu.photoLink || running.has(menu.id)) return;
  running.add(menu.id);
  try {
    const result = await look(menu);
    if (!navigator.onLine) return;
    await db.menus.update(menu.id, { photoLink: '' });
    toast(foundText(result) || t('No photos behind that link, so I’m searching online.'));
    releasePhotos(menu.id);
  } catch (error) {
    // Offline: the link stays, and the menu tries again once there is a connection.
    console.error(error);
  } finally {
    running.delete(menu.id);
  }
}
