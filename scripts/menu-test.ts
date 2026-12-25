import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, parse } from 'node:path';
import { imageType } from '../server/images.js';
import { menuModel } from '../server/ai.js';
import { readMenuPage } from '../server/menu-reader.js';
import { traceRead } from '../server/trace.js';
import type { ReadEvent } from '../shared/types.js';

// Reads every picture in test-menus with the real AI, so the results can be compared by eye.
process.loadEnvFile('.env.local');
const folder = 'test-menus';
const results = join(folder, 'results');
mkdirSync(results, { recursive: true });

// Names after the command read only those pictures, such as "npm run menu-test -- crepes".
const wanted = process.argv.slice(2);
const files = readdirSync(folder)
  .filter((name) => /\.(jpe?g|png|webp)$/i.test(extname(name)))
  .filter((name) => !wanted.length || wanted.includes(parse(name).name));
if (!files.length) console.log(`Put 3 to 5 menu pictures into ${folder} first.`);
if (files.length && !process.env.OPENROUTER_API_KEY) {
  console.log('Add OPENROUTER_API_KEY to .env.local first.');
  process.exit(1);
}

// Reads one picture and gives back what it cost.
async function test(file: string) {
  const image = readFileSync(join(folder, file));
  const type = imageType(image);
  if (!type) {
    console.log(`${file}: not a JPEG, PNG or WebP picture`);
    return 0;
  }
  const events: ReadEvent[] = [];
  const started = Date.now();
  try {
    const result = await readMenuPage(
      image,
      type,
      process.env.OPENROUTER_API_KEY ?? '',
      (event) => events.push(event),
      AbortSignal.timeout(100_000),
    );
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    await traceRead('menu-test', started, image.length, result);
    const dishes = events.flatMap((event) => (event.type === 'dish' ? [event.dish] : []));
    console.log(`\n${file}: ${dishes.length} dishes, ${seconds} s, $${result.cost.toFixed(4)}`);
    // Everything that is not a dish: the café, set menus and problems.
    for (const event of events) if (event.type !== 'dish') console.log(JSON.stringify(event));
    // One line per dish, to compare with the real menu.
    for (const dish of dishes)
      console.log(
        [
          dish.menu ? `[${dish.menu} ${dish.course}]` : '',
          dish.section ?? '',
          dish.name,
          dish.description ?? '',
          dish.price ?? '',
          `${dish.printed ? '' : '(usual) '}${dish.ingredients.join(', ')}`,
          `look: ${dish.look}`,
        ].join(' | '),
      );
    // Also saved as a file, to compare different models later.
    writeFileSync(join(results, `${parse(file).name}.json`), JSON.stringify(events, null, 2));
    return result.cost;
  } catch (error) {
    console.log(`${file}: ${error instanceof Error ? error.message : 'failed'}`);
    return 0;
  }
}

// All pictures are read at the same time, because each one takes a while.
const costs = await Promise.all(files.map(test));
const total = costs.reduce((sum, cost) => sum + cost, 0);
if (files.length) console.log(`\nModel: ${menuModel()}. Total cost: $${total.toFixed(4)}`);
