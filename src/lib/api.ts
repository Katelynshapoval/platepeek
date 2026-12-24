import type { FoundPhoto, ReadEvent, Usage } from '../../shared/types';
import type { PageProblem } from '../data/db';
import { accessCode } from './access';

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
const post = (path: string, data: unknown) =>
  call(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  });

// Sends one menu page and gives back each dish as soon as it is read.
export async function* readMenu(picture: Blob, signal: AbortSignal): AsyncGenerator<ReadEvent> {
  const response = await call('read-menu', { method: 'POST', body: picture, signal });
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

// Finds photo addresses for a dish. This uses one search.
export async function findPhotos(dish: string, drink: boolean) {
  const response = await post('photos', { dish, drink });
  return ((await response.json()) as { photos: FoundPhoto[] }).photos;
}

// Fetches one found photo through our server.
export async function copyPhoto({ url, thumb, sig }: FoundPhoto) {
  return (await post('photo', { url, thumb, sig })).blob();
}

// Gets the numbers for Settings.
export async function getUsage() {
  return (await (await call('usage')).json()) as Usage;
}
