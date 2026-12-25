import { requireAccess } from '../server/access.js';
import { failure, Problem, readLimited } from '../server/http.js';
import { imageType } from '../server/images.js';
import { readMenuPage } from '../server/menu-reader.js';
import { readStream } from '../server/read-stream.js';

// Vercel refuses bodies above 4.5 MB, and the app shrinks pictures to far less.
const MAX_BYTES = 4_000_000;

// The kind of food, if it is known. It is short, so it cannot become an instruction of its own.
function hintFrom(request: Request) {
  try {
    return decodeURIComponent(request.headers.get('x-platepeek-hint') ?? '').slice(0, 80);
  } catch {
    return '';
  }
}

// Reads one menu page.
export async function POST(request: Request) {
  try {
    const person = requireAccess(request);
    const image = await readLimited(request, MAX_BYTES);
    // Checked before the AI is asked, so a wrong file costs nothing.
    const type = imageType(image);
    if (!type) throw new Problem('bad-file');
    const hint = hintFrom(request);
    return readStream(person.name, image.length, (send, signal) =>
      readMenuPage(image, type, person.aiKey, send, signal, hint),
    );
  } catch (error) {
    return failure(error);
  }
}
