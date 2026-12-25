import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { searchPhotos } from '../server/photo-search.js';

// What to look for, whether it is a drink, and whether the words say enough on their own.
const bodySchema = z.object({
  dish: z.string().trim().min(1).max(160),
  drink: z.boolean().catch(false),
  exact: z.boolean().catch(false),
});

// Finds photos of one dish.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    const { dish, drink, exact } = body.data;
    return json({ photos: await searchPhotos(dish, drink, AbortSignal.timeout(20_000), exact) });
  } catch (error) {
    return failure(error);
  }
}
