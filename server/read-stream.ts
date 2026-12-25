import type { ReadEvent } from '../shared/types.js';
import { Problem } from './http.js';
import type { ReadResult } from './menu-reader.js';
import { traceRead } from './trace.js';

type Read = (send: (event: ReadEvent) => void, signal: AbortSignal) => Promise<ReadResult>;

// Runs one reading and sends back one line of JSON per dish.
export function readStream(person: string, size: number, read: Read) {
  const stop = new AbortController();
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ReadEvent) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      const started = Date.now();
      let result: ReadResult | null = null;
      let problem: Problem | null = null;
      try {
        result = await read(send, AbortSignal.any([stop.signal, AbortSignal.timeout(100_000)]));
        send({ type: 'done', cost: result.cost });
      } catch (error) {
        problem = error instanceof Problem ? error : new Problem('busy');
        send({ type: 'problem', code: problem.code });
      }
      // Also records failures, so they can be looked up later.
      await traceRead(person, started, size, result, problem?.code);
      if (!stop.signal.aborted) controller.close();
    },
    // The phone went away, so the AI should stop too.
    cancel: () => stop.abort(),
  });
  return new Response(body, {
    headers: { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' },
  });
}
