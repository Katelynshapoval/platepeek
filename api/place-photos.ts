import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { guestReviews } from '../server/places.js';

const bodySchema = z.object({
  id: z.string().regex(/^[\w-]{10,200}$/),
  // Captions and reviews come in this language, so they fit the menu.
  language: z.enum(['en', 'es']).catch('es'),
});

// Gets the reviews of one café on Google Maps, with the photos of its guests.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    return json(await guestReviews(body.data.id, body.data.language, AbortSignal.timeout(40_000)));
  } catch (error) {
    return failure(error);
  }
}
