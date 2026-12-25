import type { GuestPhoto, Place } from '../shared/types.js';
import { Problem } from './http.js';
import type { PlaceQuery } from './maps-link.js';
import { sign } from './sign.js';

// Reviews come in pages of 20, and every page costs one search.
const REVIEW_PAGES = 3;
const MAX_PHOTOS = 120;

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

// Finds up to three cafés with this name, or the one with this ID. This costs three searches.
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

// Collects the photos that guests added to their reviews.
export async function guestPhotos(placeId: string, signal: AbortSignal) {
  const photos: GuestPhoto[] = [];
  let next = '';
  for (let page = 0; page < REVIEW_PAGES; page++) {
    let data: Data;
    try {
      data = await ask('reviews', { placeId, ...(next && { nextPageToken: next }) }, signal);
    } catch (error) {
      // The first page is worth keeping when only the second one fails.
      if (photos.length) break;
      throw error;
    }
    for (const review of list(data.reviews))
      for (const media of list(review.media)) {
        const url = text(media.imageUrl);
        if (!url.startsWith('https://') || url.length > 1900) continue;
        photos.push({
          photo: { url, thumb: url, sig: sign(url, url) },
          caption: text(media.caption).slice(0, 200),
          text: text(review.snippet).slice(0, 1000),
        });
      }
    next = text(data.nextPageToken);
    if (!next) break;
  }
  // Those with a dish name below them are the useful ones, so they stay when there are too many.
  return photos
    .sort((a, b) => Number(b.caption !== '') - Number(a.caption !== ''))
    .slice(0, MAX_PHOTOS);
}
