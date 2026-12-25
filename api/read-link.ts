import { z } from 'zod';
import { requireAccess } from '../server/access.js';
import { failure, Problem, readJson } from '../server/http.js';
import { matchMenuPhotos, readMenuPage, readMenuPdf, readMenuText } from '../server/menu-reader.js';
import { readStream } from '../server/read-stream.js';
import { openWebMenu } from '../server/web-menu.js';

const bodySchema = z.object({
  url: z.url().max(1000),
  hint: z.string().max(80).catch(''),
  // The names of a saved menu that only needs photos.
  dishes: z.array(z.string().max(160)).max(300).optional(),
});

// Reads the menu on a café's website, which can be a page, a PDF or a picture.
export async function POST(request: Request) {
  try {
    const person = requireAccess(request);
    const body = bodySchema.safeParse(await readJson(request, 60_000));
    if (!body.success) throw new Problem('bad-file');
    const { url, hint, dishes } = body.data;
    // Old links without "s" are tried in the safe way.
    const address = url.replace(/^http:/i, 'https:');
    let menu;
    try {
      menu = await openWebMenu(address, AbortSignal.timeout(30_000));
    } catch (error) {
      // Any other failure means that the website did not answer.
      throw error instanceof Problem && error.code === 'setup' ? error : new Problem('no-menu');
    }
    const found = menu;
    const size = found.form === 'text' ? found.texts.join('').length : found.bytes.length;
    return readStream(person.name, size, (send, signal) => {
      if (dishes) {
        // A file or a single picture has no photos that could be taken over.
        const { texts, photos } = found.form === 'text' ? found : { texts: [], photos: [] };
        return matchMenuPhotos(texts, photos, dishes, person.aiKey, send, signal);
      }
      if (found.form === 'text')
        return readMenuText(found.texts, found.photos, person.aiKey, send, signal, hint);
      if (found.form === 'pdf') return readMenuPdf(found.bytes, person.aiKey, send, signal, hint);
      return readMenuPage(found.bytes, found.type, person.aiKey, send, signal, hint);
    });
  } catch (error) {
    return failure(error);
  }
}
