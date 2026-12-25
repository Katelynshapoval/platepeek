import type { ProblemCode } from '../shared/types.js';

// The web status that belongs to each problem.
const STATUS: Record<ProblemCode, number> = {
  'no-access': 401,
  limit: 429,
  credit: 402,
  searches: 429,
  busy: 502,
  unreadable: 422,
  'no-menu': 422,
  'bad-file': 400,
  setup: 500,
};

// An expected failure that the app knows how to explain.
export class Problem extends Error {
  constructor(readonly code: ProblemCode) {
    super(code);
  }
}

// Answers with JSON that is never stored on the way.
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

// Turns any error into a short code, so internal details never reach the phone.
export function failure(error: unknown) {
  if (error instanceof Problem) return json({ code: error.code }, STATUS[error.code]);
  console.error(error instanceof Error ? error.message : 'Unknown error');
  return json({ code: 'busy' }, STATUS.busy);
}

// Reads a body but stops as soon as it is larger than allowed.
export async function readLimited(
  source: { headers: Headers; body: ReadableStream<Uint8Array> | null },
  limit: number,
) {
  if (Number(source.headers.get('content-length')) > limit) throw new Problem('bad-file');
  if (!source.body) throw new Problem('bad-file');
  const reader = source.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Problem('bad-file');
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

// Reads a small JSON body. Anything else is refused.
export async function readJson(request: Request, limit = 10_000) {
  try {
    return JSON.parse((await readLimited(request, limit)).toString('utf8')) as unknown;
  } catch {
    throw new Problem('bad-file');
  }
}
