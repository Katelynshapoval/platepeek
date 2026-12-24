import { createHmac, timingSafeEqual } from 'node:crypto';
import { Problem } from './http.js';

// A short or missing secret could be guessed, so nothing works without a good one.
function secret() {
  const value = process.env.SIGNING_SECRET ?? '';
  if (value.length < 32) throw new Problem('setup');
  return value;
}

// Signs both addresses of a photo together, so neither can be swapped.
export function sign(url: string, thumb: string) {
  return createHmac('sha256', secret()).update(`${url}\n${thumb}`).digest('base64url');
}

// Compares in constant time, so the signature cannot be guessed step by step.
export function isSigned(url: string, thumb: string, sig: string) {
  const expected = Buffer.from(sign(url, thumb));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
