import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const PICTURE = 'src/assets/hero.jpg';
const CODE = 'e2e-code-'.padEnd(43, 'x');

type Dish = Record<string, unknown>;

export const DISHES: Dish[] = [
  {
    name: 'Tortitas con frutos rojos',
    price: '€8.50',
    section: 'Brunch',
    ingredients: ['tortitas', 'frambuesas', 'arándanos'],
    printed: false,
    kind: 'sweet',
  },
  {
    name: 'Shakshuka',
    price: '€9.00',
    section: 'Brunch',
    ingredients: ['huevos', 'tomate'],
    printed: true,
    kind: 'savoury',
  },
  {
    name: 'Tarta de queso vasca',
    price: '€5.50',
    section: 'Tartas',
    ingredients: [],
    printed: false,
    kind: 'sweet',
  },
  {
    name: 'Matcha latte con hielo',
    price: null,
    section: 'Bebidas',
    ingredients: ['matcha'],
    printed: true,
    kind: 'drink',
  },
];

type Server = {
  // The answer for each page of a menu. The last one is repeated.
  menus?: (Dish[] | { code: string; status?: number })[];
  photos?: number | string;
  picture?: (address: string) => string;
};

// Replaces the server, so tests cost nothing and always get the same answers.
export async function useServer(
  page: Page,
  { menus = [DISHES], photos = 4, picture }: Server = {},
) {
  const calls = { menu: 0, search: 0, copy: 0 };
  await page.route('**/api/read-menu', async (route) => {
    const answer = menus[Math.min(calls.menu++, menus.length - 1)]!;
    if (!Array.isArray(answer)) {
      if (answer.status)
        return route.fulfill({ status: answer.status, json: { code: answer.code } });
      return route.fulfill({ body: `${JSON.stringify({ type: 'problem', code: answer.code })}\n` });
    }
    const lines = [
      { type: 'cafe', name: 'Café Marlow' },
      ...answer.map((dish) => ({ type: 'dish', dish })),
      { type: 'done', cost: 0.004 },
    ];
    return route.fulfill({ body: lines.map((line) => `${JSON.stringify(line)}\n`).join('') });
  });
  await page.route('**/api/photos', async (route) => {
    calls.search++;
    if (typeof photos === 'string') return route.fulfill({ status: 429, json: { code: photos } });
    const { dish } = route.request().postDataJSON() as { dish: string };
    const list = Array.from({ length: photos }, (_, index) => {
      const url = `https://photos.test/${encodeURIComponent(dish)}/${index}.jpg`;
      return { url, thumb: url, sig: 'signed' };
    });
    return route.fulfill({ json: { photos: list } });
  });
  await page.route('**/api/photo', async (route) => {
    calls.copy++;
    const { url } = route.request().postDataJSON() as { url: string };
    return route.fulfill({
      contentType: 'image/jpeg',
      body: readFileSync(picture?.(url) ?? PICTURE),
    });
  });
  await page.route('**/api/usage', (route) =>
    route.fulfill({
      json: { today: 0.004, month: 0.07, leftToday: 0.096, creditLeft: 4.86, searchesLeft: 2214 },
    }),
  );
  return calls;
}

// Opens the app through the private link, past the "put it on your phone" screen.
export async function openApp(page: Page, path = '/') {
  await page.addInitScript(() => localStorage.setItem('platepeek-install-seen', '1'));
  await page.goto(`${path}#${CODE}`);
  await expect(page).not.toHaveURL(/#/);
}

export async function scan(page: Page) {
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(page.getByRole('heading', { name: 'Your menu is ready' })).toBeVisible();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
