import { requireAccess } from '../server/access.js';
import { failure, Problem, readLimited } from '../server/http.js';
import { imageType } from '../server/images.js';
import { readMenuPage, type ReadResult } from '../server/menu-reader.js';
import { traceRead } from '../server/trace.js';
import type { ReadEvent } from '../shared/types.js';

// Vercel refuses bodies above 4.5 MB, and the app shrinks pictures to far less.
const MAX_BYTES = 4_000_000;

// Reads one menu page and sends back one line of JSON per dish.
export async function POST(request: Request) {
  try {
    const person = requireAccess(request);
    const image = await readLimited(request, MAX_BYTES);
    // Checked before the AI is asked, so a wrong file costs nothing.
    const type = imageType(image);
    if (!type) throw new Problem('bad-file');

    const stop = new AbortController();
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (event: ReadEvent) => {
          if (!stop.signal.aborted)
            controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        };
        const started = Date.now();
        let result: ReadResult | null = null;
        let problem: Problem | null = null;
        try {
          const signal = AbortSignal.any([stop.signal, AbortSignal.timeout(100_000)]);
          result = await readMenuPage(image, type, person.aiKey, send, signal);
          send({ type: 'done', cost: result.cost });
        } catch (error) {
          problem = error instanceof Problem ? error : new Problem('busy');
          send({ type: 'problem', code: problem.code });
        }
        // Also records failures, so they can be looked up later.
        await traceRead(person.name, started, image.length, result, problem?.code);
        if (!stop.signal.aborted) controller.close();
      },
      // The phone went away, so the AI should stop too.
      cancel: () => stop.abort(),
    });
    return new Response(body, {
      headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' },
    });
  } catch (error) {
    return failure(error);
  }
}
