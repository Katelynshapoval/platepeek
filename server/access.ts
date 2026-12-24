import { createHash, timingSafeEqual } from 'node:crypto';
import { Problem } from './http.js';

export const CODE_HEADER = 'x-platepeek-code';

const hash = (text: string) => createHash('sha256').update(text).digest();

// Reads "name:code" pairs. Codes that are too short to be safe are ignored.
function people() {
  return (process.env.ACCESS_CODES ?? '')
    .split(',')
    .map((pair) => pair.trim().split(':'))
    .flatMap(([name, code]) => (name && code && code.length >= 32 ? [{ name, code }] : []));
}

// Lets a request through only with a valid private link. Without codes, nobody gets in.
export function requireAccess(request: Request) {
  const given = hash(request.headers.get(CODE_HEADER) ?? '');
  // Hashing first makes both sides equally long, so the comparison takes the same time.
  const person = people().find(({ code }) => timingSafeEqual(hash(code), given));
  if (!person) throw new Problem('no-access');

  // A person can have their own key with their own daily limit, for example OPENROUTER_API_KEY_ANNA.
  const ownKey = process.env[`OPENROUTER_API_KEY_${person.name.toUpperCase()}`];
  return { name: person.name, aiKey: ownKey || process.env.OPENROUTER_API_KEY || '' };
}
