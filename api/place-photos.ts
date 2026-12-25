import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { guestPhotos } from '../server/places.js';

const bodySchema = z.object({ id: z.string().regex(/^[\w-]{10,200}$/) });

// Gets the photos that guests of one café added on Google Maps.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    return json({ photos: await guestPhotos(body.data.id, AbortSignal.timeout(25_000)) });
  } catch (error) {
    return failure(error);
  }
}
