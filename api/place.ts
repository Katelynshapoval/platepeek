import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { findPlaces } from '../server/places.js';

const bodySchema = z.object({
  cafe: z.string().trim().min(1).max(80),
  town: z.string().trim().max(80).catch(''),
});

// Finds a café on Google Maps.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    const { cafe, town } = body.data;
    return json({ places: await findPlaces(cafe, town, AbortSignal.timeout(20_000)) });
  } catch (error) {
    return failure(error);
  }
}
