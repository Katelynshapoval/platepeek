import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Everything in "dist" is public, so no key or private code may ever end up there.
test('the finished app contains no keys', () => {
  const files = readdirSync('dist', { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(js|css|html|webmanifest|svg|map)$/.test(entry.name))
    .map((entry) => readFileSync(join(entry.parentPath, entry.name), 'utf8'))
    .join('\n');
  expect(files.length).toBeGreaterThan(100_000);
  expect(files).not.toMatch(/sk-or-|lsv2_|API_KEY|ACCESS_CODES|SIGNING_SECRET/);

  const env = existsSync('.env.local') ? readFileSync('.env.local', 'utf8') : '';
  const secrets = env
    .split('\n')
    .filter((line) => /^(\w*(KEY\w*|SECRET)|ACCESS_CODES)=/.test(line))
    .flatMap((line) => line.slice(line.indexOf('=') + 1).split(/[,:]/))
    .map((value) => value.trim())
    .filter((value) => value.length >= 16);
  // The value itself stays out of the test report.
  expect(secrets.some((secret) => files.includes(secret))).toBe(false);
});
