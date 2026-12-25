import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { openMapsLink } from '../server/maps-link.js';
import { findPlaces } from '../server/places.js';

const bodySchema = z.object({
  cafe: z.string().trim().max(80).catch(''),
  town: z.string().trim().max(80).catch(''),
  // A link to the café on Google Maps, used instead of the name.
  link: z.string().trim().max(4000).catch(''),
});

// Finds a café on Google Maps.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    const { cafe, town, link } = body.data;
    if (!cafe && !link) throw new Problem('bad-file');
    const signal = AbortSignal.timeout(20_000);
    const query = link ? await openMapsLink(link, signal) : { q: `${cafe} ${town}`.trim() };
    // A link that leads to no café costs no search.
    return json({ places: query ? await findPlaces(query, signal) : [] });
  } catch (error) {
    return failure(error);
  }
}
