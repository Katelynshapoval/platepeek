import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

// Makes a private link for one person: npm run link -- anna
const name = (process.argv[2] ?? 'me').toLowerCase();
if (!/^[a-z0-9]{1,20}$/.test(name)) {
  console.error('Use a short name with only letters and numbers.');
  process.exit(1);
}

const file = '.env.local';
let env = readFileSync(existsSync(file) ? file : '.env.example', 'utf8');
// Reads and changes single lines, so everything else in the file stays as it is.
const read = (key: string) => env.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1]?.trim() ?? '';
const write = (key: string, value: string) => {
  const line = new RegExp(`^${key}=.*$`, 'm');
  env = line.test(env)
    ? env.replace(line, `${key}=${value}`)
    : `${env.trimEnd()}\n${key}=${value}\n`;
};

// A second link for the same name replaces the first one.
const code = randomBytes(32).toString('base64url');
const others = read('ACCESS_CODES')
  .split(',')
  .filter((pair) => pair && !pair.startsWith(`${name}:`));
write('ACCESS_CODES', [...others, `${name}:${code}`].join(','));
if (!read('SIGNING_SECRET')) write('SIGNING_SECRET', randomBytes(32).toString('base64url'));
writeFileSync(file, env);

console.log(`\nPrivate link for ${name}. Keep it secret.\n`);
console.log(`On this computer:  http://localhost:5173/#${code}`);
console.log(`Once it is online: https://YOUR-ADDRESS.vercel.app/#${code}\n`);
console.log(
  'Then copy ACCESS_CODES and SIGNING_SECRET from .env.local into the Vercel settings.\n',
);
