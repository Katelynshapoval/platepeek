import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { searchPhotos } from '../server/photo-search.js';

// A dish name and whether it is a drink.
const bodySchema = z.object({
  dish: z.string().trim().min(1).max(160),
  drink: z.boolean().catch(false),
});

// Finds photos of one dish.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    return json({
      photos: await searchPhotos(body.data.dish, body.data.drink, AbortSignal.timeout(20_000)),
    });
  } catch (error) {
    return failure(error);
  }
}
