import { expect, test } from '@playwright/test';
import { DISHES, openApp, PICTURE, scan, skipQuestions, useServer } from './helpers';

// Any broken script or blocked file fails the test it happens in.
test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error;
  });
  page.on('console', (message) => {
    if (/Content Security Policy/i.test(message.text())) throw new Error(message.text());
  });
});

test('scans a menu, shows its photos and opens it again without new costs', async ({ page }) => {
  const calls = await useServer(page);
  await openApp(page);
  await scan(page);
  await expect(page.getByRole('heading', { name: 'Café Marlow' })).toBeVisible();
  for (const section of ['Brunch', 'Tartas', 'Bebidas'])
    await expect(page.getByRole('heading', { name: section })).toBeVisible();
  await page.getByRole('heading', { name: 'Bebidas' }).scrollIntoViewIfNeeded();
  await expect(page.locator('main img')).toHaveCount(4);
  await expect.poll(() => calls.copy).toBe(12);
  await page.reload();
  await expect(page.locator('main img')).toHaveCount(4);
  expect(calls).toEqual({ menu: 1, search: 4, copy: 12 });
});

test('merges a second page and remembers photos for the next menu', async ({ page }) => {
  const extra = { ...DISHES[1], name: 'Ramen' };
  const calls = await useServer(page, { menus: [DISHES, [DISHES[0]!, extra], DISHES] });
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles([PICTURE, PICTURE]);
  await expect(page.getByText('5 dishes found')).toBeVisible();
  expect(calls.search).toBe(0);
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await page.getByRole('heading', { name: 'Bebidas' }).scrollIntoViewIfNeeded();
  await expect.poll(() => calls.search).toBe(5);
  await page.getByRole('button', { name: 'Back' }).click();
  await scan(page);
  await expect(page.locator('main img').first()).toBeVisible();
  expect(calls.search).toBe(5);
});

test('looks at a dish, saves it, writes a note and edits it', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: /^Tortitas/ }).click();
  await expect(page.getByText('€8.50 at Café Marlow')).toBeVisible();
  await expect(page.getByText('Usually made with')).toBeVisible();
  await expect(page.getByText('1 of 3', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Next photo' }).click();
  await expect(page.getByText('2 of 3', { exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved' })).toBeVisible();

  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByLabel('What did you think?').fill('Super fluffy');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByRole('button', { name: /My note Super fluffy/ })).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Name').fill('Tortitas grandes');
  await page.getByLabel('Price').fill('€9.90');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('€9.90 at Café Marlow')).toBeVisible();

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Remove dish' }).click();
  await expect(page.getByText('Your note about it is deleted too.')).toBeVisible();
  await page.getByRole('button', { name: 'Keep it' }).click();
  await page.getByRole('button', { name: 'Remove dish' }).click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Café Marlow' })).toBeVisible();
  await expect(page.getByText('Tortitas')).toHaveCount(0);
});

test('changes the photo of a dish, also to an own one', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: /^Shakshuka/ }).click();
  const first = page.getByRole('img', { name: 'Shakshuka, photo 1' });
  await expect(page.getByText('1 of 3', { exact: true })).toBeVisible();
  const before = await first.getAttribute('src');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('button', { name: 'Change photo' }).click();
  // Only a tap searches for more photos.
  await expect(page.getByText('Nothing is searched until you tap the button.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Photo \d$/ })).toHaveCount(3);
  await page.getByRole('button', { name: 'Search with these words' }).click();
  await page.getByRole('button', { name: 'Photo 4', exact: true }).click();
  await page.getByRole('button', { name: 'Use this photo' }).click();
  await expect(page.getByRole('heading', { name: 'Edit this dish' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText('1 of 4', { exact: true })).toBeVisible();
  expect(await first.getAttribute('src')).not.toBe(before);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  // What was typed is still there after adding a photo.
  await page.getByLabel('Description').fill('With feta');
  await page.getByLabel('Add my photo').setInputFiles(PICTURE);
  await expect(page.getByText('Photo added')).toBeVisible();
  await expect(page.getByLabel('Description')).toHaveValue('With feta');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('1 of 5', { exact: true })).toBeVisible();
});

test('adds, edits and deletes an own meal without any connection to the server', async ({
  page,
}) => {
  const calls = await useServer(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Add a meal' }).click();
  await page.getByRole('button', { name: 'Save to Favourites' }).click();
  await expect(page.getByText('Give your meal a name.')).toBeVisible();
  await page.getByLabel('Name').fill('Pancakes');
  await page.getByLabel('Recipe link').fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Save to Favourites' }).click();
  await expect(page.getByText('This link doesn’t work.')).toBeVisible();
  await page.getByLabel('Recipe link').fill('example.com/pancakes');
  await page.getByLabel('Add a photo').setInputFiles(PICTURE);
  await expect(page.getByRole('img', { name: 'Your meal' })).toBeVisible();
  await page.getByRole('button', { name: 'Save to Favourites' }).click();

  await expect(page.getByText('My photo')).toBeVisible();
  await page.getByRole('button', { name: 'Sweet' }).click();
  await expect(page.getByText('Nothing saved here yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Home made' }).click();
  await page.getByRole('button', { name: 'Pancakes' }).click();
  const recipe = page.getByRole('link', { name: 'Open recipe' });
  await expect(recipe).toHaveAttribute('href', 'https://example.com/pancakes');
  await expect(recipe).toHaveAttribute('rel', 'noopener noreferrer');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Name').fill('Fluffy pancakes');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Fluffy pancakes' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
  expect(calls).toEqual({ menu: 0, search: 0, copy: 0 });
});

test('gives a heart back in Favourites, and forgets it after leaving', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: 'Save Shakshuka' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('link', { name: 'Favourites' }).click();
  const heart = page.getByRole('button', { name: 'Save Shakshuka' });
  await expect(heart).toHaveAttribute('aria-pressed', 'true');
  await heart.click();
  await expect(heart).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('link', { name: 'Menus' }).click();
  await page.getByRole('link', { name: 'Favourites' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
});

test('searches all menus, and offers photos for anything else', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.goto('/menus');
  await page.getByRole('button', { name: 'Search all my menus' }).click();
  await page.getByLabel('Dish').fill('QUÉSO');
  await expect(page.getByText('1 dish in 1 menu')).toBeVisible();
  await page.getByLabel('Dish').fill('ramen');
  await expect(page.getByRole('heading', { name: 'No ramen in your menus' })).toBeVisible();
  await page.getByRole('button', { name: 'Show me photos of ramen' }).click();
  await expect(page.getByRole('img', { name: 'ramen, photo 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Save to Favourites' }).click();
  await expect(page.getByRole('heading', { name: 'ramen' })).toBeVisible();
});

test('marks prices from a delivery app', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Add a meal' }).click();
  await page.getByRole('button', { name: 'Uber Eats or Glovo' }).click();
  await page.getByRole('button', { name: 'Uber Eats', exact: true }).click();
  await page.getByLabel('Café name').fill('Little Fern');
  await page.getByLabel('Choose screenshots').setInputFiles([PICTURE]);
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('heading', { name: 'Little Fern' })).toBeVisible();
  await expect(page.getByText('Prices from Uber Eats')).toBeVisible();
  await expect(page.getByText('€8.50 on Uber Eats')).toBeVisible();
});

test('renames a menu, and deletes it with its favourites', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: 'Save Shakshuka' }).click();
  await page.getByRole('button', { name: 'Edit menu' }).click();
  await page.getByLabel('Café name').fill('Corner Table');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('heading', { name: 'Corner Table' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit menu' }).click();
  await page.getByRole('button', { name: 'Delete this menu' }).click();
  await expect(page.getByText('That includes: 1 favourite.')).toBeVisible();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No menus yet' })).toBeVisible();
  const inFavourites = page.getByRole('heading', { name: 'Shakshuka' });
  await page.getByRole('link', { name: 'Favourites' }).click();
  await expect(page.getByRole('heading', { name: 'Nothing saved yet' })).toBeVisible();
  await expect(inFavourites).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(inFavourites).toBeVisible();
});

for (const [code, status, title] of [
  ['unreadable', 0, 'I can’t read this one'],
  ['busy', 502, 'That didn’t work'],
  ['limit', 0, 'Enough for today'],
  ['credit', 0, 'AI credit is used up'],
  ['no-access', 401, 'This phone needs your link'],
  ['setup', 500, 'A key is missing'],
] as const)
  test(`explains the problem "${code}"`, async ({ page }) => {
    await useServer(page, { menus: [{ code, status }] });
    await openApp(page);
    await page.getByLabel('Upload').setInputFiles(PICTURE);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  });

test('keeps the pictures after a failure and reads them again', async ({ page }) => {
  await useServer(page, { menus: [{ code: 'busy', status: 502 }, DISHES] });
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('4 dishes found')).toBeVisible();
});

test('keeps the first page when the second one fails', async ({ page }) => {
  await useServer(page, { menus: [DISHES, { code: 'unreadable' }] });
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles([PICTURE, PICTURE]);
  await expect(page.getByText('Page 2 couldn’t be read.')).toBeVisible();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('heading', { name: 'Brunch' })).toBeVisible();
});

test('offers Google and an own photo when no searches are left', async ({ page }) => {
  await useServer(page, { photos: 'searches' });
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: /Shakshuka.*Find a photo/ }).click();
  await expect(page.getByRole('heading', { name: 'No photo searches left' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Search on Google' })).toHaveAttribute(
    'href',
    /Shakshuka/,
  );
  await page.getByLabel('Use my own photo').setInputFiles(PICTURE);
  await expect(page.getByRole('heading', { name: 'Café Marlow' })).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(1);
});

test('refuses a file that is not a picture', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles('package.json');
  await expect(page.getByRole('heading', { name: 'That picture didn’t open' })).toBeVisible();
});

test('works without a link for looking, and accepts a pasted one', async ({ page }) => {
  await useServer(page);
  await skipQuestions(page);
  await page.goto('/');
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await page.getByRole('button', { name: 'Paste my link' }).click();
  await page.getByLabel('Paste your link').fill('hello');
  await page.getByRole('button', { name: 'Link this phone' }).click();
  await expect(page.getByText('That isn’t a complete PlatePeek link.')).toBeVisible();
  await page.getByLabel('Paste your link').fill(`https://x.app/#${'z'.repeat(43)}`);
  await page.getByRole('button', { name: 'Link this phone' }).click();
  await expect(page.getByText('$4.86')).toBeVisible();
});

test('opens saved menus in flight mode', async ({ page, context }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await expect(page.locator('main img').first()).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Café Marlow' })).toBeVisible();
  await expect(page.locator('main img').first()).toBeVisible();
  await page.goto('/');
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(page.getByRole('heading', { name: 'No internet' })).toBeVisible();
});

test('returns to the same place in a long menu', async ({ page }) => {
  const long = Array.from({ length: 30 }, (_, index) => ({
    ...DISHES[1],
    name: `Plato ${index + 1}`,
  }));
  await useServer(page, { menus: [long] });
  await openApp(page);
  await scan(page);
  await page.getByRole('button', { name: /^Plato 20/ }).scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(500);
  await page.getByRole('button', { name: /^Plato 20/ }).click();
  await expect(page.getByRole('heading', { name: 'Plato 20' })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(before);
});
