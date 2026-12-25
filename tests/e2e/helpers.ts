import { expect, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export const PICTURE = 'public/app-icon-512.png';
const CODE = 'e2e-code-'.padEnd(43, 'x');

type Dish = Record<string, unknown>;
// A set menu is sent the way the server does, and everything else is a dish.
type Line = Dish;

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

const course = (name: string, course: number, choose = true) => ({
  name,
  price: null,
  ingredients: [],
  printed: true,
  kind: 'savoury',
  menu: 'Menú del día',
  course,
  choose,
});

// A fixed price with a choice for the first two courses.
export const SET_MENU: Dish[] = [
  { type: 'set', set: { menu: 'Menú del día', price: '14,50 € + IVA', includes: 'pan y agua' } },
  course('Gazpacho', 1),
  course('Ensalada mixta', 1),
  course('Merluza', 2),
  course('Pollo asado', 2),
  course('Flan', 3, false),
];

type Server = {
  // The answer for each page of a menu. The last one is repeated.
  menus?: (Line[] | { code: string; status?: number })[];
  photos?: number | string;
  picture?: (address: string) => string;
};

// Replaces the server, so tests cost nothing and always get the same answers.
export async function useServer(
  page: Page,
  { menus = [DISHES], photos = 4, picture }: Server = {},
) {
  const calls = { menu: 0, search: 0, copy: 0 };
  await page.route(/\/api\/read-(menu|link)$/, async (route) => {
    const answer = menus[Math.min(calls.menu++, menus.length - 1)]!;
    if (!Array.isArray(answer)) {
      if (answer.status)
        return route.fulfill({ status: answer.status, json: { code: answer.code } });
      return route.fulfill({ body: `${JSON.stringify({ type: 'problem', code: answer.code })}\n` });
    }
    const lines = [
      { type: 'cafe', name: 'Café Marlow' },
      ...answer.map((line) => (line.type === 'set' ? line : { type: 'dish', dish: line })),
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

// Skips the questions of the first visit: the language and "put it on your phone".
export const skipQuestions = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem('platepeek-install-seen', '1');
    if (!localStorage.getItem('platepeek-language'))
      localStorage.setItem('platepeek-language', 'en');
  });

// Opens the app through the private link.
export async function openApp(page: Page, path = '/') {
  await skipQuestions(page);
  await page.goto(`${path}#${CODE}`);
  await expect(page).not.toHaveURL(/#/);
}

export async function scan(page: Page) {
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(page.getByRole('heading', { name: 'Your menu is ready' })).toBeVisible();
  await page.getByRole('button', { name: 'Open the menu' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}
