import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, Problem, readJson, readLimited } from '../server/http.js';
import { imageType } from '../server/images.js';
import { safeFetch } from '../server/safe-fetch.js';
import { isSigned } from '../server/sign.js';

const MAX_BYTES = 4_000_000;
// Only what the server handed out itself is accepted.
const bodySchema = z.object({
  url: z.string().max(2000),
  thumb: z.string().max(2000),
  sig: z.string().max(100),
});

// Copies one found photo, because websites do not let the phone read their pictures directly.
export async function POST(request: Request) {
  try {
    requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new Problem('bad-file');
    const { url, thumb, sig } = body.data;
    // Without this check, anyone could make the server open any address.
    if (!isSigned(url, thumb, sig)) throw new Problem('bad-file');

    // Some sites refuse, so the small version from the search is the backup.
    for (const address of new Set([url, thumb])) {
      try {
        const response = await safeFetch(address, AbortSignal.timeout(8000));
        if (!response.ok) continue;
        const bytes = await readLimited(response, MAX_BYTES);
        const type = imageType(bytes);
        if (!type) continue;
        return new Response(new Uint8Array(bytes), {
          headers: {
            'content-type': type,
            'cache-control': 'no-store',
            'x-content-type-options': 'nosniff',
          },
        });
      } catch {
        continue;
      }
    }
    throw new Problem('bad-file');
  } catch (error) {
    return failure(error);
  }
}
