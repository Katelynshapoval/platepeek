import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { checkPhotos, type Wanted } from '../server/photo-check.js';
import { searchPhotos } from '../server/photo-search.js';

// What to look for, whether it is a drink, and whether the words say enough on their own.
const bodySchema = z.object({
  dish: z.string().trim().min(1).max(160),
  drink: z.boolean().catch(false),
  exact: z.boolean().catch(false),
  // What the menu says about the dish, to check that the photos really show it.
  name: z.string().trim().max(160).catch(''),
  about: z.string().trim().max(300).catch(''),
});

// Finds photos of one dish, and leaves out those that show something else.
async function find(body: z.infer<typeof bodySchema>, aiKey: string) {
  const signal = AbortSignal.timeout(27_000);
  const wanted: Wanted = { name: body.name || body.dish, about: body.about };
  let searches = 0;
  const onSearch = () => searches++;
  const first = await searchPhotos(body.dish, body.drink, signal, body.exact, onSearch);
  if (!first.length || !aiKey) return { photos: first, cost: 0, searches };
  let cost = 0;
  try {
    const checked = await checkPhotos(first, wanted, aiKey, signal);
    cost += checked.cost;
    if (checked.photos.length || !checked.words) return { photos: checked.photos, cost, searches };
    // Nothing fits, for example only cows for a dish named after a breed. Better words get one more try.
    const second = await searchPhotos(checked.words, body.drink, signal, true, onSearch);
    const again = await checkPhotos(second, wanted, aiKey, signal);
    return { photos: again.photos, cost: cost + again.cost, searches };
  } catch (error) {
    // Without the AI, unchecked photos are still better than none.
    console.error(error instanceof Error ? error.message : 'Photos could not be checked');
    return { photos: cost ? [] : first, cost, searches };
  }
}

export async function POST(request: Request) {
  try {
    const { aiKey } = requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    return json(await find(body.data, aiKey));
  } catch (error) {
    return failure(error);
  }
}
