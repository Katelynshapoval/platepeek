import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { openMapsLink } from '../server/maps-link.js';
import { findPlaces, PLACE_SEARCHES } from '../server/places.js';

const bodySchema = z.object({ link: z.string().trim().min(1).max(4000) });

// Finds the café behind a Google Maps link.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    const signal = AbortSignal.timeout(20_000);
    const query = await openMapsLink(body.data.link, signal);
    // A link that leads to no café costs no search.
    if (!query) return json({ places: [], searches: 0 });
    return json({ places: await findPlaces(query, signal), searches: PLACE_SEARCHES });
  } catch (error) {
    return failure(error);
  }
}
