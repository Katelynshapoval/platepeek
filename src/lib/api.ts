import type {
  FoundPhoto,
  GuestAnswer,
  GuestPhoto,
  GuestQuestion,
  Place,
  ReadEvent,
  Review,
  Usage,
} from '../../shared/types';
import type { MenuPage, PageProblem } from '../data/db';
import { accessCode } from './access';
import { chosenLanguage } from './i18n';

// A failed request, with a code that says which screen explains it.
class ApiError extends Error {
  constructor(readonly code: PageProblem) {
    super(code);
  }
}

export const problemOf = (error: unknown): PageProblem =>
  error instanceof ApiError ? error.code : navigator.onLine ? 'busy' : 'offline';

// Asks our own server, always with the private code.
async function call(path: string, init: RequestInit = {}) {
  if (!navigator.onLine) throw new ApiError('offline');
  if (!accessCode()) throw new ApiError('no-access');
  const response = await fetch(`/api/${path}`, {
    ...init,
    headers: { ...init.headers, 'x-platepeek-code': accessCode() },
  });
  if (response.ok) return response;
  const body = (await response.json().catch(() => ({}))) as { code?: PageProblem };
  throw new ApiError(body.code ?? 'busy');
}

// Sends a small request as JSON.
const post = (path: string, data: unknown, signal?: AbortSignal) =>
  call(path, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });

// Sends one menu page or its web address, and gives back each dish as soon as it is read.
export async function* readMenu(
  { picture, link }: Pick<MenuPage, 'picture' | 'link'>,
  hint: string,
  signal: AbortSignal,
  // With the names of known dishes, a website only gives their photos.
  dishes?: string[],
): AsyncGenerator<ReadEvent> {
  const response = link
    ? await post('read-link', { url: link, hint, dishes }, signal)
    : await call('read-menu', {
        method: 'POST',
        body: picture,
        signal,
        // Headers only carry simple letters.
        headers: { 'x-platepeek-hint': encodeURIComponent(hint) },
      });
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let text = '';
  for (;;) {
    const { done, value } = await reader.read();
    text += value ?? '';
    const lines = text.split('\n');
    // The last piece can be half a line, so it waits for the rest.
    text = lines.pop() ?? '';
    for (const line of lines) if (line) yield JSON.parse(line) as ReadEvent;
    if (done) return;
  }
}

type PhotoWish = { dish: string; drink: boolean; exact: boolean; name: string; about: string };

// Finds photo addresses for a dish. This uses one search, or two if the first finds nothing that fits.
export async function findPhotos(wish: PhotoWish) {
  const answer = await post('photos', wish);
  return (await answer.json()) as { photos: FoundPhoto[]; cost?: number; searches?: number };
}

// Fetches one found photo through our server.
export async function copyPhoto({ url, thumb, sig }: FoundPhoto) {
  return (await post('photo', { url, thumb, sig })).blob();
}

// Finds the café behind a Google Maps link.
export async function findPlaces(link: string) {
  const answer = await post('place', { link });
  return (await answer.json()) as { places: Place[]; searches?: number };
}

// Gets the reviews of its guests, with their photos.
export async function getGuestReviews(id: string) {
  const answer = await post('place-photos', { id, language: chosenLanguage() ?? 'es' });
  return (await answer.json()) as {
    photos: GuestPhoto[];
    reviews: Review[];
    searches?: number;
  };
}

// Finds out which dishes some of these photos and reviews are about.
export const matchGuests = async (question: GuestQuestion) =>
  (await (await post('match-guests', question)).json()) as GuestAnswer;

// Gets the numbers for Settings.
export async function getUsage() {
  return (await (await call('usage')).json()) as Usage;
}
