import { expect, test, type Page } from '@playwright/test';
import { DISHES, openApp, PICTURE, scan, SET_MENU, useServer } from './helpers';

const LONG = {
  ...DISHES[1]!,
  name: 'Superextralangesfrühstückspfannkuchengericht with everything on it and a little more',
  price: '€12.50 / €18.90 for two',
};

// Finds what is cut off, hangs over the edge, is hard to tap, or has no name for a screen reader.
const findProblems = () => {
  const width = innerWidth;
  const problems: string[] = [];
  if (document.documentElement.scrollWidth > width) problems.push('The page moves sideways');
  if (document.querySelectorAll('h1').length !== 1) problems.push('Not exactly one main title');
  for (const element of document.querySelectorAll('button,a,label,h1,h2,p,dt,dd,input,textarea')) {
    const box = element.getBoundingClientRect();
    // The filter chips scroll sideways on purpose.
    if (!box.width || element.closest('.overflow-x-auto')) continue;
    const name = (element.getAttribute('aria-label') ?? element.textContent ?? '').trim();
    if (box.right > width + 1 || box.left < -1) problems.push(`Over the edge: ${name}`);
    if (!element.matches('button,a')) continue;
    if (!name) problems.push('A button without a name');
    if (box.height < 44 || box.width < 44) problems.push(`Too small to tap: ${name}`);
  }
  for (const image of document.querySelectorAll('img'))
    if (!image.hasAttribute('alt')) problems.push('A picture without a description');
  return problems;
};

const check = async (page: Page, screen: string) => {
  await expect(page.locator('h1').first(), screen).toBeVisible();
  expect(await page.evaluate(findProblems), screen).toEqual([]);
};

for (const [name, width, height, font] of [
  ['a normal phone', 390, 844, 16],
  ['a small phone', 320, 568, 16],
  ['very large text', 360, 640, 24],
  ['a computer', 1280, 800, 16],
] as const)
  test.describe(name, () => {
    test.use({ viewport: { width, height } });
    test.beforeEach(async ({ page }) => {
      await page.addInitScript((size) => {
        addEventListener('DOMContentLoaded', () => {
          const sheet = new CSSStyleSheet();
          sheet.replaceSync(`html{font-size:${size}px}`);
          document.adoptedStyleSheets = [sheet];
        });
      }, font);
    });

    test('menus and dishes fit', async ({ page }) => {
      await useServer(page, { menus: [[...DISHES, LONG]] });
      await openApp(page);
      await check(page, 'Home');
      await scan(page);
      await check(page, 'Menu');
      const menu = new URL(page.url()).pathname;
      await page.getByRole('button', { name: 'Edit menu' }).click();
      await check(page, 'Edit menu');
      await page.getByRole('button', { name: 'Delete this menu' }).click();
      await check(page, 'Delete menu');
      await page.goBack();
      await page.getByRole('button', { name: /^Superextra/ }).click();
      await check(page, 'Dish');
      const dish = page.url();
      for (const part of ['edit', 'photos', 'note', 'sections']) {
        await page.goto(`${dish}/${part}`);
        await check(page, part);
      }
      for (const path of [
        `${menu}/add`,
        `${menu}/place`,
        `${menu}/website`,
        '/menus',
        '/settings',
        '/search',
      ]) {
        await page.goto(path);
        await check(page, path);
      }
      await page.getByLabel('Dish').fill('Superextra');
      await check(page, 'Search results');
      await page.getByLabel('Dish').fill('Donaudampfschifffahrtsgesellschaft');
      await check(page, 'No results');
    });

    test('other screens fit', async ({ page }) => {
      await useServer(page);
      await openApp(page);
      for (const path of [
        '/menus',
        '/favourites',
        '/delivery',
        '/link',
        '/section/new',
        '/type?dish=Ramen',
        '/add',
      ]) {
        await page.goto(path);
        await check(page, path);
      }
      await page.getByLabel('Name').fill(LONG.name);
      await page.getByLabel('Recipe link').fill('example.com/a');
      await page.getByRole('button', { name: 'Save to Favourites' }).click();
      await check(page, 'Favourites');
      await page.getByRole('button', { name: LONG.name }).click();
      await check(page, 'Own meal');
      await page.getByRole('button', { name: 'Delete' }).click();
      await check(page, 'Delete meal');
    });

    // Spanish words are longer.
    test('set menus and Spanish fit', async ({ page }) => {
      await useServer(page, { menus: [[...SET_MENU, ...DISHES, LONG]] });
      await openApp(page);
      await scan(page);
      await page.getByRole('button', { name: /^Menú del día/ }).click();
      await check(page, 'Set menu');
      await page.evaluate(() => localStorage.setItem('platepeek-language', 'es'));
      const set = new URL(page.url()).pathname;
      for (const path of [set, `${set}/edit`, '/', '/menus', '/favourites', '/link', '/settings']) {
        await page.goto(path);
        await check(page, `Spanish ${path}`);
      }
      await page.goto('/menus');
      await page.getByRole('button', { name: /^Café Marlow/ }).click();
      await check(page, 'Spanish menu');
      await page.getByRole('button', { name: 'Editar carta' }).click();
      await check(page, 'Spanish edit menu');
    });

    test('problems fit', async ({ page }) => {
      const codes = ['unreadable', 'busy', 'limit', 'credit', 'no-access', 'setup'];
      await useServer(page, { menus: codes.map((code) => ({ code })) });
      await openApp(page);
      for (const code of codes) {
        await page.goto('/');
        await page.getByLabel('Upload').setInputFiles(PICTURE);
        await expect(page).toHaveURL(/scan/);
        await expect(page.getByText('Stop here')).toHaveCount(0);
        await check(page, code);
      }
    });
  });
