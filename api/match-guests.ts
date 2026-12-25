import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { matchGuests } from '../server/guest-match.js';
import { failure, json, Problem, readJson } from '../server/http.js';
import { isSigned } from '../server/sign.js';

// Every photo costs a little, so one request can only bring a few.
const MAX_PHOTOS = 24;

const bodySchema = z.object({
  dishes: z.array(z.object({ name: z.string().max(160), about: z.string().max(300) })).max(300),
  reviews: z.array(z.string().max(1000)).max(40),
  photos: z
    .array(
      z.object({
        photo: z.object({
          url: z.string().max(2000),
          thumb: z.string().max(2000),
          sig: z.string().max(100),
        }),
        caption: z.string().max(200),
        shows: z.string().max(120).optional(),
        review: z.number().int().min(0).max(40),
      }),
    )
    .max(200),
});

// Says which dishes some guest photos and reviews belong to.
export async function POST(request: Request) {
  try {
    const { aiKey } = requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request, 300_000));
    if (!body.success) throw new Problem('bad-file');
    const { photos } = body.data;
    if (photos.filter(({ shows }) => shows === undefined).length > MAX_PHOTOS)
      throw new Problem('bad-file');
    // Only photos that came from this server are looked at.
    if (!photos.every(({ photo: { url, thumb, sig } }) => isSigned(url, thumb, sig)))
      throw new Problem('bad-file');
    return json(await matchGuests(body.data, aiKey, AbortSignal.timeout(50_000)));
  } catch (error) {
    return failure(error);
  }
}
