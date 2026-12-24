import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join, parse } from 'node:path';
import { imageType } from '../server/images.js';
import { menuModel, readMenuPage } from '../server/menu-reader.js';
import { traceRead } from '../server/trace.js';
import type { ReadDish } from '../shared/types.js';

// Reads every picture in test-menus with the real AI, so the results can be compared by eye.
process.loadEnvFile('.env.local');
const folder = 'test-menus';
const results = join(folder, 'results');
mkdirSync(results, { recursive: true });

const files = readdirSync(folder).filter((name) => /\.(jpe?g|png|webp)$/i.test(extname(name)));
if (!files.length) console.log(`Put 3 to 5 menu pictures into ${folder} first.`);
if (files.length && !process.env.OPENROUTER_API_KEY) {
  console.log('Add OPENROUTER_API_KEY to .env.local first.');
  process.exit(1);
}

// One picture after the other, so the times can be compared.
let total = 0;
for (const file of files) {
  const image = readFileSync(join(folder, file));
  const type = imageType(image);
  if (!type) {
    console.log(`${file}: not a JPEG, PNG or WebP picture`);
    continue;
  }
  const dishes: ReadDish[] = [];
  const started = Date.now();
  try {
    const result = await readMenuPage(
      image,
      type,
      process.env.OPENROUTER_API_KEY ?? '',
      (event) => {
        if (event.type === 'dish') dishes.push(event.dish);
        if (event.type === 'problem') console.log(`${file}: ${event.code}`);
      },
      AbortSignal.timeout(100_000),
    );
    total += result.cost;
    await traceRead('menu-test', started, image.length, result);
    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log(`\n${file}: ${dishes.length} dishes, ${seconds} s, $${result.cost.toFixed(4)}`);
    // A table to compare with the real menu.
    console.table(
      dishes.map((dish) => ({
        section: dish.section ?? '',
        name: dish.name,
        price: dish.price ?? '',
        ingredients: `${dish.printed ? '' : '(usual) '}${dish.ingredients.join(', ')}`,
      })),
    );
    // Also saved as a file, to compare different models later.
    writeFileSync(join(results, `${parse(file).name}.json`), JSON.stringify(dishes, null, 2));
  } catch (error) {
    console.log(`${file}: ${error instanceof Error ? error.message : 'failed'}`);
  }
}
if (files.length) console.log(`\nModel: ${menuModel()}. Total cost: $${total.toFixed(4)}`);
