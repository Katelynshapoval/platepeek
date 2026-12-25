import type { GuestAnswer, GuestPhoto, GuestQuestion, Review } from '../../shared/types';
import { db, type Dish } from '../data/db';
import { matchGuests } from './api';
import { aboutDish, keepPhoto, PHOTOS_PER_DISH } from './photos';
import { toKey } from './text';

// Photos are looked at in small groups, so the AI does not mix them up. Text alone is easy.
const PHOTOS_AT_ONCE = 12;
const REVIEWS_AT_ONCE = 20;
const GROUPS_AT_ONCE = 5;
// The server takes this many dishes.
const MAX_DISHES = 300;
const MAX_REVIEWS_PER_DISH = 12;

type Group = { reviews: Review[]; photos: GuestPhoto[] };

// Puts reviews and their photos into groups. A review always stays together with its photos.
export function groupReviews(reviews: Review[], photos: GuestPhoto[]) {
  const groups: Group[] = [];
  let group: Group | undefined;
  for (const review of reviews) {
    const own = photos.filter((photo) => photo.review === review.id);
    if (!review.text && !own.length) continue;
    const isFull =
      !group ||
      group.reviews.length >= REVIEWS_AT_ONCE ||
      (own.length > 0 && group.photos.length + own.length > PHOTOS_AT_ONCE);
    if (isFull) groups.push((group = { reviews: [], photos: [] }));
    group!.reviews.push(review);
    group!.photos.push(...own);
  }
  return groups;
}

// Photos from older versions do not know their review, so one is made from their text.
function withReviews(photos: GuestPhoto[], reviews: Review[]) {
  const known = new Set(reviews.map(({ id }) => id));
  const made = new Map<string, Review>();
  const linked = photos.map((photo) => {
    if (photo.review && known.has(photo.review)) return photo;
    const id = `text ${photo.text}`;
    made.set(id, { id, author: '', stars: 0, date: '', text: photo.text, link: '' });
    return { ...photo, review: id };
  });
  return { photos: linked, reviews: [...reviews, ...made.values()] };
}

export type GuestPick = { photo: GuestPhoto; points: number };
type Result = {
  // For each name of a dish, its photos with the best first, and its reviews.
  picks: Map<string, GuestPick[]>;
  reviews: Map<string, Review[]>;
  // All photos, now with what they show.
  photos: GuestPhoto[];
  cost: number;
};

const add = <T>(map: Map<string, T[]>, key: string, item: T) => {
  const list = map.get(key);
  if (list) list.push(item);
  else map.set(key, [item]);
};

// Finds the photos and reviews of guests that belong to these dishes.
export async function findGuestMatches(
  dishes: Dish[],
  guestPhotos: GuestPhoto[],
  guestReviews: Review[],
): Promise<Result> {
  const { photos, reviews } = withReviews(guestPhotos, guestReviews);
  // The same dish can be in several set menus. The AI only gets it once.
  const names = [...new Map(dishes.map((dish) => [dish.key, dish])).values()].slice(0, MAX_DISHES);
  const wanted = names.map((dish) => ({ name: dish.name, about: aboutDish(dish) }));
  const result: Result = { picks: new Map(), reviews: new Map(), photos: guestPhotos, cost: 0 };
  // An empty text says that the photo shows no food, so nobody has to look at it again.
  const useful = photos.filter(({ shows }) => shows !== '');
  const groups = groupReviews(reviews, useful);
  const seen = new Map<string, string>();
  let failed: unknown;
  let answered = false;

  const take = (group: Group, answer: GuestAnswer) => {
    answered = true;
    result.cost += answer.cost;
    // Photos the AI says nothing about show no food.
    for (const { photo } of group.photos) if (!seen.has(photo.url)) seen.set(photo.url, '');
    for (const { photo: place, shows, dish, points } of answer.photos) {
      const photo = group.photos[place];
      if (!photo) continue;
      seen.set(photo.photo.url, shows || photo.shows || photo.caption || '?');
      const name = dish === null ? undefined : names[dish];
      if (name) add(result.picks, name.key, { photo, points });
    }
    for (const { review: place, dish } of answer.mentions) {
      const review = group.reviews[place];
      const name = names[dish];
      if (!review?.text || !name || !review.stars) continue;
      const list = result.reviews.get(name.key) ?? [];
      if (!list.includes(review)) add(result.reviews, name.key, review);
    }
  };

  // Once every dish has enough sure photos, no more of them are looked at, because each one costs AI credit.
  const hasEnough = () =>
    names.every(({ key }) => {
      const sure = result.picks.get(key)?.filter(({ points }) => points > 1) ?? [];
      return sure.length >= PHOTOS_PER_DISH;
    });

  const work = async () => {
    for (let next = groups.shift(); next; next = groups.shift()) {
      const photos = hasEnough() ? next.photos.filter(({ shows }) => shows) : next.photos;
      const group = { reviews: next.reviews.filter(({ text }) => text || photos.length), photos };
      const { reviews: some, photos: own } = group;
      if (!some.length) continue;
      const question: GuestQuestion = {
        dishes: wanted,
        reviews: some.map(({ text }) => text),
        photos: own.map(({ photo, caption, shows, review }) => ({
          photo,
          caption,
          shows,
          review: some.findIndex(({ id }) => id === review),
        })),
      };
      try {
        take(group, await matchGuests(question));
      } catch (error) {
        // One group that fails does not spoil the others.
        failed = error;
      }
    }
  };
  await Promise.all(Array.from({ length: GROUPS_AT_ONCE }, work));
  if (failed && !answered) throw failed;

  // A caption that names the dish comes first, and then what is clear to see.
  const value = ({ photo, points }: GuestPick, key: string) =>
    points * 2 + (mentions(photo.caption, key) ? 3 : 0);
  for (const [key, list] of result.picks) list.sort((a, b) => value(b, key) - value(a, key));
  result.photos = guestPhotos.map((photo) =>
    seen.has(photo.photo.url) ? { ...photo, shows: seen.get(photo.photo.url) } : photo,
  );
  return result;
}

// True if all words of the dish stand together in the text.
const mentions = (text: string, key: string) =>
  key.length > 2 && ` ${toKey(text)} `.includes(` ${key} `);

// How many of the longer words are in the text too. "pulled pork, jalapeños" is a good sign.
function shared(text: string, words: string) {
  const list = new Set(toKey(text).split(' '));
  return new Set(
    toKey(words)
      .split(' ')
      .filter((word) => word.length > 3 && list.has(word)),
  ).size;
}

// Sorts guest photos for one dish. Those that name the dish come first, then those that look like it.
export function sortGuestPhotos(photos: GuestPhoto[], dish: Pick<Dish, 'key'> & Partial<Dish>) {
  const words = `${dish.name ?? dish.key} ${aboutDish(dish)}`;
  return photos
    .filter(({ shows }) => shows !== '')
    .map((guest) => {
      const { caption, text, shows = '' } = guest;
      const points = mentions(caption, dish.key) ? 2 : mentions(text, dish.key) ? 1 : 0;
      return { guest, points, order: points * 10 + shared(`${caption} ${shows}`, words) };
    })
    .sort((a, b) => b.order - a.order);
}

// A photo from the café itself, or one that the person chose, is better than one from a guest.
export async function hasBetterPhoto({ photoIds: [first], picked }: Dish) {
  const photo = first ? await db.photos.get(first) : undefined;
  return !!photo && (photo.own || photo.from === 'website' || photo.id === picked);
}

// Gives a dish the photos that guests took of it. Returns false if none of them could be used.
async function givePhotos(dish: Dish, picks: GuestPick[]) {
  const ids: string[] = [];
  const free = picks.filter(({ photo }) => !dish.dropped?.includes(photo.photo.url));
  const sure = free.filter(({ points }) => points > 1);
  // One that only looks similar is still from this café, so it is better than any search.
  for (const { photo } of sure.length ? sure : free.slice(0, 1)) {
    if (ids.length >= PHOTOS_PER_DISH) break;
    const id = await keepPhoto(photo.photo, 'review').catch(() => null);
    if (id && !ids.includes(id)) ids.push(id);
  }
  if (!ids.length) return false;
  return db.transaction('rw', db.dishes, db.photos, async () => {
    const entry = await db.dishes.get(dish.id);
    if (!entry || entry.photoState === 'off') return false;
    // A clean-up at the same moment can remove a new photo.
    const kept = (await db.photos.bulkGet(ids)).filter((photo) => !!photo).map(({ id }) => id);
    if (!kept.length) return false;
    const old = (await db.photos.bulkGet(entry.photoIds)).filter((photo) => !!photo);
    const better = await hasBetterPhoto(entry);
    // Photos of the real dish take the place of those from a search.
    const others = old
      .filter(
        ({ id, own, from }) =>
          !kept.includes(id) && (own || from !== 'search' || id === entry.picked),
      )
      .map(({ id }) => id);
    const photoIds = better
      ? [...others.slice(0, 1), ...kept, ...others.slice(1)]
      : [...kept, ...others];
    await db.dishes.update(dish.id, { photoIds, photoState: 'ready' });
    return true;
  });
}

// Puts photos and reviews of guests on their dishes. Gives back how many dishes got each.
export async function giveGuestMatches(dishes: Dish[], { picks, reviews }: Result) {
  let withPhotos = 0;
  let withReviews = 0;
  for (const dish of dishes) {
    const found = reviews.get(dish.key);
    if (found?.length) {
      // The newest first, because a kitchen changes.
      const list = [...found].sort((a, b) => b.date.localeCompare(a.date));
      await db.dishes.update(dish.id, { reviews: list.slice(0, MAX_REVIEWS_PER_DISH) });
      withReviews++;
    }
    const photos = picks.get(dish.key);
    // A photo from the website may still be on its way.
    const isWaiting = !!dish.webPhoto && !dish.photoIds.length;
    if (photos && !isWaiting && dish.photoState !== 'off' && (await givePhotos(dish, photos)))
      withPhotos++;
  }
  return { photos: withPhotos, reviews: withReviews };
}
