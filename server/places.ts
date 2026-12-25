import type { GuestPhoto, Place, Review } from '../shared/types.js';
import { Problem } from './http.js';
import type { PlaceQuery } from './maps-link.js';
import { sign } from './sign.js';

// Reviews come in pages of 20, and every page costs one search. Google's own order "most relevant"
// has by far the most photos. One page of the newest reviews adds dishes that are new on the menu.
const RELEVANT_PAGES = 4;
const MAX_PHOTOS = 150;
// One guest who took forty photos must not push out all the others.
const PHOTOS_PER_REVIEW = 6;

type Data = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const list = (value: unknown) => (Array.isArray(value) ? (value as Data[]) : []);

// Asks Google Maps through Serper.
async function ask(path: 'maps' | 'reviews', body: Data, signal: AbortSignal) {
  const key = process.env.SERPER_API_KEY;
  if (!key) throw new Problem('setup');
  const response = await fetch(`https://google.serper.dev/${path}`, {
    method: 'POST',
    signal,
    headers: { 'x-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Problem(response.status >= 500 ? 'busy' : 'searches');
  return (await response.json()) as Data;
}

// What finding a café costs.
export const PLACE_SEARCHES = 3;

// Finds up to three cafés with this name, or the one with this ID.
export async function findPlaces(query: PlaceQuery, signal: AbortSignal) {
  const data = await ask('maps', query, signal);
  return list(data.places)
    .map((place): Place => {
      const website = text(place.website);
      return {
        id: text(place.placeId),
        name: text(place.title).slice(0, 80),
        address: text(place.address).slice(0, 200),
        website: /^https?:\/\//.test(website) ? website.slice(0, 1000) : '',
      };
    })
    .filter(({ id, name }) => id && name)
    .slice(0, 3);
}

// Asks for a photo that is large enough to look good on a phone.
const large = (url: string) =>
  /^https:\/\/lh\d+\.googleusercontent\.com\//.test(url)
    ? url.replace(/=[^=/]*$/, '=w1000-k-no')
    : url;

// Collects some pages of reviews, one after the other because each one leads to the next.
async function reviewPages(body: Data, pages: number, signal: AbortSignal) {
  const reviews: Data[] = [];
  let searches = 0;
  let next = '';
  for (let page = 0; page < pages; page++) {
    try {
      const data = await ask('reviews', { ...body, ...(next && { nextPageToken: next }) }, signal);
      searches++;
      reviews.push(...list(data.reviews));
      next = text(data.nextPageToken);
    } catch (error) {
      // The first pages are worth keeping when only a later one fails.
      if (reviews.length) break;
      throw error;
    }
    if (!next) break;
  }
  return { reviews, searches };
}

// Gets the reviews of a café with the photos in them. Google translates them into the language asked for.
export async function guestReviews(placeId: string, language: string, signal: AbortSignal) {
  const body = { placeId, hl: language };
  const [relevant, newest] = await Promise.all([
    reviewPages({ ...body, sortBy: 'mostRelevant' }, RELEVANT_PAGES, signal),
    // Only an extra, so it may fail.
    reviewPages({ ...body, sortBy: 'newest' }, 1, signal).catch(() => ({
      reviews: [],
      searches: 0,
    })),
  ]);

  const reviews = new Map<string, Review>();
  const photos: GuestPhoto[] = [];
  const seen = new Set<string>();
  for (const data of [...relevant.reviews, ...newest.reviews]) {
    const user = (data.user ?? {}) as Data;
    const words = text(data.snippet).slice(0, 1000);
    const id = text(data.id).slice(0, 200) || `${reviews.size} ${text(user.name)}`;
    if (reviews.has(id)) continue;
    const link = text(data.link);
    const stars = typeof data.rating === 'number' ? Math.round(data.rating) : 0;
    reviews.set(id, {
      id,
      author: text(user.name).slice(0, 80),
      stars: Math.min(5, Math.max(0, stars)),
      date: text(data.isoDate).slice(0, 10),
      text: words,
      link: link.startsWith('https://www.google.com/') && link.length < 1000 ? link : '',
    });
    for (const media of list(data.media).slice(0, PHOTOS_PER_REVIEW)) {
      const url = large(text(media.imageUrl));
      if (!url.startsWith('https://') || url.length > 1900 || seen.has(url)) continue;
      seen.add(url);
      const caption = text(media.caption).slice(0, 200);
      photos.push({
        photo: { url, thumb: url, sig: sign(url, url) },
        caption,
        text: words,
        review: id,
      });
    }
  }
  // Those with a caption are the most useful ones, so they stay when there are too many.
  const kept = photos.sort((a, b) => Number(b.caption !== '') - Number(a.caption !== ''));
  return {
    reviews: [...reviews.values()],
    photos: kept.slice(0, MAX_PHOTOS),
    searches: relevant.searches + newest.searches,
  };
}
