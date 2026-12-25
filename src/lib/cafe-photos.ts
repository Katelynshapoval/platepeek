import type { Place } from '../../shared/types';
import { db, type Menu } from '../data/db';
import { menuDishes, setPlace } from '../data/menus';
import { findPlaces, getGuestPhotos } from './api';
import { t } from './i18n';
import { giveGuestPhotos, releasePhotos } from './photos';
import { safeLink } from './text';
import { toast } from './toast';
import { takeWebsitePhotos } from './web-photos';

const MAPS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google|(www\.|maps\.)?google\.[a-z.]+)$/;

// A social network shows no menu that could be read.
export const isSocial = (link: string) => /instagram|facebook|tiktok|linktr/i.test(link);

export const isMapsLink = (link: string) => URL.canParse(link) && MAPS.test(new URL(link).hostname);

// Takes the link out of a pasted text. The Maps app puts the name of the café in front of it.
export const linkIn = (text: string) => safeLink(/https?:\/\/\S+/i.exec(text)?.[0] ?? text);

// The dishes that still have no photo and want one.
const missing = async (menuId: string) =>
  (await menuDishes(menuId)).filter((dish) => !dish.photoIds.length && dish.photoState !== 'none');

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

// Looks for photos where the person said: first the café's website, then the reviews of its guests.
async function look({ id, photoLink = '' }: Menu) {
  let place: Place | undefined;
  let website = photoLink;
  if (isMapsLink(photoLink)) {
    await attempt(async () => {
      [place] = await findPlaces({ link: photoLink });
      return 0;
    });
    website = place?.website && !isSocial(place.website) ? place.website : '';
  }
  const fromWebsite = website
    ? await attempt(async () => {
        const result = await takeWebsitePhotos(id, website, new AbortController().signal);
        return result.used ?? 0;
      })
    : 0;
  // Reviews cost two searches, so they are only read if something is still missing.
  const cafe = place;
  const fromGuests =
    cafe && (await missing(id)).length
      ? await attempt(async () => {
          const photos = await getGuestPhotos(cafe.id);
          await setPlace(id, cafe, photos);
          return giveGuestPhotos(id, photos, true);
        })
      : 0;
  return { fromWebsite, fromGuests };
}

const running = new Set<string>();

// Finds the café's own photos for a new menu. Only after that, the online search does the rest.
export async function findCafePhotos(menu: Menu) {
  if (!menu.photoLink || running.has(menu.id)) return;
  running.add(menu.id);
  try {
    const { fromWebsite, fromGuests } = await look(menu);
    if (!navigator.onLine) return;
    await db.menus.update(menu.id, { photoLink: '' });
    const found = [
      fromWebsite > 0 && t('{n} from their website', { n: fromWebsite }),
      fromGuests > 0 && t('{n} from Google reviews', { n: fromGuests }),
    ].filter(Boolean);
    toast(
      found.length
        ? t('Photos: {list}', { list: found.join(', ') })
        : t('No photos behind that link, so I’m searching online.'),
    );
    releasePhotos(menu.id);
  } catch (error) {
    // Offline: the link stays, and the menu tries again once there is a connection.
    console.error(error);
  } finally {
    running.delete(menu.id);
  }
}
