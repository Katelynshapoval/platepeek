import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { matchGuestPhotos } from '../server/menu-reader.js';
import { guestPhotos } from '../server/places.js';

const bodySchema = z.object({
  id: z.string().regex(/^[\w-]{10,200}$/),
  // The names on the menu that needs photos.
  dishes: z.array(z.string().max(160)).max(300).catch([]),
});

// Gets the photos that guests of one café added on Google Maps.
export async function POST(request: Request) {
  try {
    const { aiKey } = requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request, 60_000));
    if (!body.success) throw new Problem('bad-file');
    const { id, dishes } = body.data;
    const photos = await guestPhotos(id, AbortSignal.timeout(25_000));
    // Without the AI, the photos are still there to choose from.
    const found = await matchGuestPhotos(photos, dishes, aiKey, AbortSignal.timeout(25_000)).catch(
      (error) => {
        console.error(error instanceof Error ? error.message : 'Guest photos could not be matched');
        return { matches: [], cost: 0 };
      },
    );
    return json({ photos, ...found });
  } catch (error) {
    return failure(error);
  }
}
