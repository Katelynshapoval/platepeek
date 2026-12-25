import type { GuestPhoto, Place, Review } from '../shared/types.js';
import { Problem } from './http.js';
import type { PlaceQuery } from './maps-link.js';
import { sign } from './sign.js';

// Google's own order "most relevant" has by far the most photos. The newest reviews add dishes that
// are new on the menu. Every page costs one search.
const MAX_PHOTOS = 150;
// One guest who took forty photos must not push out all the others.
const PHOTOS_PER_REVIEW = 6;

type Data = Record<string, unknown>;
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const list = (value: unknown) => (Array.isArray(value) ? (value as Data[]) : []);

// Finds cafés and reads pages of reviews. Both services answer in the same form.
type Page = { reviews: Data[]; next: string };
type Service = {
  key?: string;
  // What finding a café costs, and how many pages hold about 80 reviews.
  placeCost: number;
  pages: number;
  places: (query: PlaceQuery, key: string, signal: AbortSignal) => Promise<Data[]>;
  reviews: (question: Question, key: string, signal: AbortSignal) => Promise<Page>;
};
type Question = { placeId: string; hl: string; newest: boolean; next: string };

// A service that hangs must leave time for the other one.
const LONGEST_WAIT = 9_000;

async function ask(url: string, init: RequestInit, signal: AbortSignal) {
  const wait = AbortSignal.any([signal, AbortSignal.timeout(LONGEST_WAIT)]);
  const response = await fetch(url, { ...init, signal: wait });
  if (!response.ok) throw new Problem(response.status >= 500 ? 'busy' : 'searches');
  return (await response.json()) as Data;
}

const askSerpApi = (question: Record<string, string>, key: string, signal: AbortSignal) =>
  ask(
    `https://serpapi.com/search.json?${new URLSearchParams({ ...question, api_key: key })}`,
    {},
    signal,
  );

const askSerper = (path: 'maps' | 'reviews', body: Data, key: string, signal: AbortSignal) =>
  ask(
    `https://google.serper.dev/${path}`,
    {
      method: 'POST',
      headers: { 'x-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    },
    signal,
  );

// The services in the order they are tried. The free searches of SerpApi come back every month, so
// Serper is only asked when SerpApi can't answer.
const services = (): Service[] => [
  {
    key: process.env.SERPAPI_API_KEY,
    placeCost: 1,
    pages: 2,
    places: async (query, key, signal) => {
      const question: Record<string, string> =
        'cid' in query
          ? { data_cid: query.cid }
          : 'placeId' in query
            ? { place_id: query.placeId }
            : { type: 'search', q: query.q, ...(query.ll && { ll: query.ll }) };
      const data = await askSerpApi({ engine: 'google_maps', ...question }, key, signal);
      // One café comes alone, and several come as a list.
      const found = data.place_results ? [data.place_results as Data] : list(data.local_results);
      return found.map((place) => ({ ...place, placeId: place.place_id }));
    },
    reviews: async ({ placeId, hl, newest, next }, key, signal) => {
      const question = {
        engine: 'google_maps_reviews',
        place_id: placeId,
        hl,
        sort_by: newest ? 'newestFirst' : 'qualityScore',
        num: newest ? '20' : '40',
        ...(next && { next_page_token: next }),
      };
      const data = await askSerpApi(question, key, signal);
      const pagination = (data.serpapi_pagination ?? {}) as Data;
      return {
        reviews: list(data.reviews).map((review) => ({
          ...review,
          id: review.review_id,
          isoDate: review.iso_date,
          media: (Array.isArray(review.images) ? review.images : []).map((imageUrl) => ({
            imageUrl,
          })),
        })),
        next: text(pagination.next_page_token),
      };
    },
  },
  {
    key: process.env.SERPER_API_KEY,
    placeCost: 3,
    pages: 4,
    places: async (query, key, signal) =>
      list((await askSerper('maps', query, key, signal)).places),
    reviews: async ({ placeId, hl, newest, next }, key, signal) => {
      const body = {
        placeId,
        hl,
        sortBy: newest ? 'newest' : 'mostRelevant',
        ...(next && { nextPageToken: next }),
      };
      const data = await askSerper('reviews', body, key, signal);
      return { reviews: list(data.reviews), next: text(data.nextPageToken) };
    },
  },
];

// Takes the first service that answers. An empty answer counts too, because both look at Google Maps.
async function firstAnswer<T>(use: (service: Service, key: string) => Promise<T>) {
  let problem: unknown = new Problem('setup');
  for (const service of services()) {
    if (!service.key) continue;
    try {
      return await use(service, service.key);
    } catch (error) {
      console.error(error instanceof Error ? error.message : 'Google Maps search failed');
      problem = error;
    }
  }
  throw problem;
}

// Finds up to three cafés with this name, or the one with this ID.
export async function findPlaces(query: PlaceQuery, signal: AbortSignal) {
  const { found, searches } = await firstAnswer(async ({ places, placeCost }, key) => ({
    found: await places(query, key, signal),
    searches: placeCost,
  }));
  const places = found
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
  return { places, searches };
}

// Asks for a photo that is large enough to look good on a phone.
const large = (url: string) =>
  /^https:\/\/lh\d+\.googleusercontent\.com\//.test(url)
    ? url.replace(/=[^=/]*$/, '=w1000-k-no')
    : url;

// Collects some pages of reviews, one after the other because each one leads to the next.
async function reviewPages(read: (next: string) => Promise<Page>, pages: number) {
  const reviews: Data[] = [];
  let searches = 0;
  let next = '';
  for (let page = 0; page < pages; page++) {
    try {
      const answer = await read(next);
      searches++;
      reviews.push(...answer.reviews);
      next = answer.next;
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
export async function guestReviews(placeId: string, hl: string, signal: AbortSignal) {
  const [relevant, newest] = await firstAnswer((service, key) => {
    const read = (newest: boolean) => (next: string) =>
      service.reviews({ placeId, hl, newest, next }, key, signal);
    return Promise.all([
      reviewPages(read(false), service.pages),
      // Only an extra, so it may fail.
      reviewPages(read(true), 1).catch(() => ({ reviews: [], searches: 0 })),
    ]);
  });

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
