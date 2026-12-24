import { requireAccess } from '../server/access.js';
import { failure, json } from '../server/http.js';
import { aiUsage } from '../server/menu-reader.js';
import { searchesLeft } from '../server/photo-search.js';
import type { Usage } from '../shared/types.js';

// Collects what was spent and what is left, for the Settings page.
export async function GET(request: Request) {
  try {
    const { aiKey } = requireAccess(request);
    const signal = AbortSignal.timeout(8000);
    // One service that does not answer must not hide the numbers of the other.
    const none = { today: null, month: null, leftToday: null, creditLeft: null };
    const [ai, searches] = await Promise.all([
      aiKey ? aiUsage(aiKey, signal).catch(() => none) : none,
      searchesLeft(signal).catch(() => null),
    ]);
    return json({ ...ai, searchesLeft: searches } satisfies Usage);
  } catch (error) {
    return failure(error);
  }
}
