import { expect, test, type Page } from '@playwright/test';
import {
  DISHES,
  openApp,
  PICTURE,
  review,
  scan,
  SEARCHES,
  SET_MENU,
  skipQuestions,
  useGuests,
  useServer,
} from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

// Pulls a card to the left, the way a finger does.
async function swipe(page: Page, name: RegExp) {
  // The page cannot be touched while it slides in.
  await expect(page.locator('html[data-move]')).toHaveCount(0);
  const box = (await button(page, name).boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 200, y);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, y, { steps: 6 });
  await page.mouse.up();
}

// Reads a menu with the photo switch off.
async function scanWithoutPhotos(page: Page) {
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(heading(page, 'Your menu is ready')).toBeVisible();
  await page.getByRole('switch', { name: 'Photos of the dishes' }).click();
  await button(page, 'Open the menu').click();
  await expect(heading(page, 'Café Marlow')).toBeVisible();
}

test('asks for the language first, and changes it in Settings', async ({ page }) => {
  await useServer(page);
  await page.addInitScript(() => localStorage.setItem('platepeek-install-seen', '1'));
  await page.goto('/');
  await button(page, 'Español').click();
  await expect(heading(page, 'Míralo antes de pedirlo')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await page.reload();
  await button(page, 'Ajustes').click();
  await button(page, 'English').click();
  await expect(heading(page, 'Settings')).toBeVisible();
  await page.goto('/menus');
  await expect(heading(page, 'No menus yet')).toBeVisible();
});

test('swipes a dish and a menu away, and brings both back', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await expect(button(page, 'Delete Shakshuka')).toBeHidden();
  await swipe(page, /^Shakshuka/);
  await button(page, 'Delete Shakshuka').click();
  await expect(button(page, /^Shakshuka/)).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(button(page, /^Shakshuka/)).toBeVisible();

  await page.goto('/menus');
  await swipe(page, /^Café Marlow/);
  // A tap on an open card only closes it.
  await button(page, /^Café Marlow/).click({ position: { x: 150, y: 60 } });
  await expect(button(page, 'Delete Café Marlow')).toBeHidden();
  await swipe(page, /^Café Marlow/);
  await button(page, 'Delete Café Marlow').click();
  await expect(heading(page, 'No menus yet')).toBeVisible();
  await button(page, 'Undo').click();
  await button(page, /^Café Marlow/).click();
  await expect(button(page, /^Shakshuka/)).toBeVisible();
});

test('shows the delete button after holding a card', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await button(page, /^Shakshuka/).click({ delay: 700 });
  await expect(button(page, 'Delete Shakshuka')).toBeVisible();
  await expect(heading(page, 'Café Marlow')).toBeVisible();
});

test('does not keep a menu, unless one changes one’s mind', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(heading(page, 'Your menu is ready')).toBeVisible();
  await button(page, 'Don’t keep this menu').click();
  await expect(heading(page, 'See it before you order it')).toBeVisible();
  await button(page, 'Undo').click();
  await page.getByRole('link', { name: 'Menus' }).click();
  await expect(button(page, /^Café Marlow/)).toBeVisible();
});

test('keeps a set menu apart and shows its dishes', async ({ page }) => {
  await useServer(page, { menus: [[...SET_MENU, ...DISHES]] });
  await openApp(page);
  await scan(page);
  await expect(button(page, /^Shakshuka/)).toBeVisible();
  await expect(button(page, /^Gazpacho/)).toHaveCount(0);
  await button(page, /^Menú del día/).click();
  await expect(page.getByText('14,50 € + IVA')).toBeVisible();
  await expect(page.getByText('pan y agua')).toBeVisible();
  // The app only shows the dishes. There is nothing to pick.
  await expect(button(page, /^Gazpacho/)).toBeVisible();
  await expect(button(page, 'Save Gazpacho')).toBeVisible();
  await expect(page.getByText(/pick one|included/i)).toHaveCount(0);
});

test('changes a price without losing the words around it', async ({ page }) => {
  await useServer(page, { menus: [[...SET_MENU, ...DISHES]] });
  await openApp(page);
  await scan(page);
  await button(page, /^Menú del día/).click();
  await page.goto(`${page.url()}/edit`);
  const price = page.getByLabel('Price');
  await expect(price).toHaveAttribute('inputmode', 'decimal');
  await expect(price).toHaveValue('14,50');
  await price.fill('');
  await price.pressSequentially('1a6,9€55');
  await expect(price).toHaveValue('16,95');
  await button(page, 'Save changes').click();
  await expect(page.getByText('16,95 € + IVA')).toBeVisible();
});

test('keeps a menu without suggested photos, and adds them later', async ({ page }) => {
  const calls = await useServer(page);
  await openApp(page);
  await scanWithoutPhotos(page);
  await expect(button(page, /^Shakshuka/)).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(0);
  // Looking at a dish costs no search either.
  await button(page, /^Shakshuka/).click();
  await expect(page.getByText('No photo yet')).toBeVisible();
  await button(page, 'Edit').click();
  await page.getByLabel('Add my photo').setInputFiles(PICTURE);
  await expect(page.getByText('Photo added')).toBeVisible();
  await button(page, 'Back').click();
  await expect(page.getByRole('img', { name: 'Shakshuka, photo 1' })).toBeVisible();
  await button(page, 'Back').click();
  await expect(page.locator('main img')).toHaveCount(1);
  expect(calls.search).toBe(0);
  await button(page, 'Find photos for all dishes').click();
  await expect(page.locator('main img').nth(1)).toBeVisible();
  await expect.poll(() => calls.search).toBeGreaterThan(0);
});

test('opens photos on the full screen and closes them again', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await button(page, /^Shakshuka/).click();
  await expect(page.getByText('1 of 3', { exact: true })).toBeVisible();
  await button(page, 'Open photo 1').click();
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByText('1 of 3')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(viewer.getByText('2 of 3')).toBeVisible();
  await viewer.getByRole('button', { name: 'Delete photo' }).click();
  await expect(page.getByText('1 of 2', { exact: true })).toBeVisible();
  // Going back never leaves the picture lying over another page.
  await button(page, 'Open photo 1').click();
  await expect(viewer).toBeVisible();
  await page.goBack();
  await expect(viewer).toHaveCount(0);
  await expect(heading(page, 'Café Marlow')).toBeVisible();
});

test('sorts favourites into an own section', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await button(page, 'Save Shakshuka').click();
  await button(page, 'Save Tortitas con frutos rojos').click();
  await page.goto('/section/new');
  await page.getByLabel('Name').fill('Brunch spots');
  await button(page, /^Shakshuka/).click();
  await button(page, 'Save').click();
  await button(page, 'Brunch spots').click();
  await expect(heading(page, 'Shakshuka')).toBeVisible();
  await expect(heading(page, 'Tortitas con frutos rojos')).toHaveCount(0);
});

test('reads a menu from a website', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await button(page, 'Website link').click();
  await page.getByLabel('Link to the menu').fill('not a link');
  await button(page, 'Read this menu').click();
  await expect(page.getByText('That isn’t a web address.')).toBeVisible();
  await page.getByLabel('Link to the menu').fill('marlow.com/menu');
  await button(page, 'Read this menu').click();
  await expect(page.getByText('4 dishes found')).toBeVisible();
});

test('takes photos and reviews of guests from Google Maps', async ({ page }) => {
  await useServer(page);
  const long = `${'The shakshuka was wonderful. '.repeat(12)}The end.`;
  await useGuests(page, [
    { dish: 1, review: review('one', 5, long), url: 'https://photos.test/1.jpg' },
    { dish: 1, review: review('two', 4, 'Good shakshuka'), url: 'https://photos.test/2.jpg' },
    { dish: 1, review: review('three', 3, 'Shakshuka, fine'), url: 'https://photos.test/3.jpg' },
  ]);
  await openApp(page);
  await scan(page);
  await button(page, 'Find photos on Google Maps').click();
  await page.getByLabel(/^Google Maps link/).fill('https://maps.app.goo.gl/AbC123');
  const asked = page.waitForRequest('**/api/place');
  await button(page, 'Find this café').click();
  expect((await asked).postDataJSON()).toEqual({ link: 'https://maps.app.goo.gl/AbC123' });
  // One café needs no question, and the app returns to the menu by itself.
  const found = 'Photos: 1 from Google reviews. Reviews on 1 dish';
  await expect(page.getByText(found)).toBeVisible();
  await button(page, /^Shakshuka.*4, 3 reviews/).click();
  await expect(page.getByText('Review', { exact: true })).toBeVisible();
  await expect(page.getByText('Photo from a review, it might be another dish')).toBeVisible();
  // The reviews lie next to each other, and long ones are cut.
  await expect(heading(page, 'What guests say')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(page.getByRole('img', { name: '5 of 5 stars' })).toHaveCount(1);
  await button(page, 'Read more').click();
  await expect(button(page, 'Read less')).toBeVisible();
  const last = page.getByRole('article').last();
  await expect(last).not.toBeInViewport();
  await button(page, 'Next review').click();
  await expect(page.getByRole('article').nth(1)).toBeInViewport({ ratio: 0.9 });
  await button(page, 'Next review').click();
  await expect(last).toBeInViewport({ ratio: 0.9 });
  // After the last one it starts again.
  await button(page, 'Next review').click();
  await expect(last).not.toBeInViewport();
});

test('asks which café it is, and looks on its website before its reviews', async ({ page }) => {
  await useServer(page);
  await useGuests(page, [
    { dish: 0, review: review('one', 5, 'Pancakes!'), url: 'https://photos.test/guest.jpg' },
  ]);
  const place = (id: string, website: string) => ({ id, name: `Bar ${id}`, address: 'x', website });
  await openApp(page);
  await scan(page);
  await expect(page.getByText('Finding a photo')).toHaveCount(0);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.route('**/api/place', (route) =>
    route.fulfill({ json: { places: [place('One', ''), place('Two', 'https://bar.test')] } }),
  );
  const url = 'https://photos.test/web.jpg';
  const match = { type: 'photo', dish: 1, photo: { url, thumb: url, sig: 's' } };
  await page.route('**/api/read-link', (route) =>
    route.fulfill({ body: `${JSON.stringify(match)}\n{"type":"done","cost":0}\n` }),
  );
  await button(page, 'Find photos on Google Maps').click();
  await page.getByLabel(/^Google Maps link/).fill('https://maps.app.goo.gl/AbC123');
  await button(page, 'Find this café').click();
  await button(page, 'Yes, this one').nth(1).click();
  const found = 'Photos: 1 from their website, 1 from Google reviews. Reviews on 1 dish';
  await expect(page.getByText(found)).toBeVisible();
  expect(asked.indexOf('/api/read-link')).toBeLessThan(asked.indexOf('/api/place-photos'));
  await button(page, /^Tortitas/).click();
  await expect(page.getByText('Review', { exact: true })).toBeVisible();
  await expect(page.getByText('Photo from a review, it might be another dish')).toBeVisible();
});

test('leaves no empty menu behind on a phone without a private link', async ({ page }) => {
  await useServer(page);
  await skipQuestions(page);
  await page.goto('/');
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(heading(page, 'This phone needs your link')).toBeVisible();
  await page.goto('/menus');
  await expect(heading(page, 'No menus yet')).toBeVisible();
});

test('gives phones a real app icon', async ({ page, request }) => {
  await useServer(page);
  await openApp(page);
  const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const manifest = (await (await request.get('/manifest.webmanifest')).json()) as {
    icons: { src: string }[];
  };
  for (const src of [icon!, ...manifest.icons.map((entry) => entry.src)])
    expect((await request.get(src)).headers()['content-type'], src).toBe('image/png');
});

test('puts photos from a website on the dishes of a saved menu', async ({ page }) => {
  const calls = await useServer(page);
  await openApp(page);
  await scanWithoutPhotos(page);
  await button(page, 'Use photos from their website').click();
  const url = 'https://photos.test/shakshuka.jpg';
  const names = DISHES.map(({ name }) => name);
  const match = {
    type: 'photo',
    dish: names.indexOf('Shakshuka'),
    photo: { url, thumb: url, sig: 's' },
  };
  await page.route('**/api/read-link', (route) =>
    route.fulfill({
      body: `${JSON.stringify(match)}\n{"type":"done","cost":0}\n`,
    }),
  );
  await page.getByLabel('Link to the menu').fill('marlow.com/menu');
  await button(page, 'Use these photos').click();
  await expect(page.getByText('Photos added to 1 dish.')).toBeVisible();
  await button(page, 'Back').click();
  await expect(page.locator('main img')).toHaveCount(1);
  await expect(button(page, /^Shakshuka.*€9\.00/)).toBeVisible();
  await button(page, /^Shakshuka/).click();
  await expect(page.getByText('Website', { exact: true })).toBeVisible();
  await button(page, 'Open photo 1').click();
  await expect(page.getByText('Their website, photos.test')).toBeVisible();
  expect(calls.search).toBe(0);
});

test('keeps Settings still while the numbers are loading', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  let answer = () => {};
  const waiting = new Promise<void>((done) => (answer = done));
  const usage = { today: 0, month: 1.5, leftToday: null, creditLeft: 4, searches: SEARCHES };
  await page.route('**/api/usage', async (route) => {
    await waiting;
    await route.fulfill({ json: usage });
  });
  await button(page, 'Settings').click();
  // Photos are chosen for each menu, so there is no switch for them here.
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(page.getByText('AI credit left')).toBeVisible();
  const place = () =>
    heading(page, 'Language').evaluate((title) => title.getBoundingClientRect().top);
  const before = await place();
  answer();
  await expect(page.getByText('$1.50')).toBeVisible();
  expect(await place()).toBe(before);
  // Every service says what is left, and what uses it.
  await expect(page.getByText('226 left')).toBeVisible();
  await expect(page.getByText('2,384 left')).toBeVisible();
  await expect(page.getByText('Café details and website')).toBeHidden();
  await page.getByText('What uses searches').click();
  await expect(page.getByText('Café details and website')).toBeVisible();
});

test('gives time to correct dishes before any photo is searched', async ({ page }) => {
  const calls = await useServer(page);
  const asked: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/photos')) asked.push(request.postDataJSON().dish);
  });
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(page.getByText('4 dishes found')).toBeVisible();
  await button(page, /^Shakshuka/).click();
  await page.getByLabel('Name', { exact: true }).fill('Duo');
  await page.getByLabel('Description').fill('crepe de jamón y queso');
  await button(page, 'Done').click();
  await expect(button(page, /^Duo.*crepe de jamón/)).toBeVisible();
  // Leaving a field open must not lose what was typed.
  await button(page, /^Tarta de queso/).click();
  await page.getByLabel('Name', { exact: true }).fill('Flan');
  expect(calls.search).toBe(0);
  await button(page, 'Open the menu').click();
  await expect(button(page, /^Flan/)).toBeVisible();
  await expect.poll(() => asked).toContain('Duo crepe de jamón y queso');
  await expect.poll(() => asked).toContain('Flan');
  expect(asked).not.toContain('Shakshuka');
});

test('looks behind a link for photos before searching online', async ({ page }) => {
  const calls = await useServer(page);
  const asked: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/api\/(place|read-link|photos)$/.test(path)) asked.push(path);
  });
  await page.route('**/api/place', (route) =>
    route.fulfill({
      json: { places: [{ id: 'x', name: 'Bar', address: '', website: 'https://bar.test' }] },
    }),
  );
  const url = 'https://photos.test/shakshuka.jpg';
  const match = { type: 'photo', dish: 1, photo: { url, thumb: url, sig: 's' } };
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(page.getByText('4 dishes found')).toBeVisible();
  await page.route('**/api/read-link', (route) =>
    route.fulfill({ body: `${JSON.stringify(match)}\n{"type":"done","cost":0}\n` }),
  );
  await page.route('**/api/place-photos', (route) =>
    route.fulfill({ json: { reviews: [], photos: [] } }),
  );
  const field = page.getByLabel('Their website or Google Maps link');
  await field.fill('not a link');
  await button(page, 'Open the menu').click();
  await expect(page.getByText('That isn’t a web address.')).toBeVisible();
  await expect(field).toBeFocused();
  await field.fill('https://maps.app.goo.gl/AbC');
  await field.blur();
  // The link turns into words, and can be taken away again.
  await expect(page.getByText('Google Maps', { exact: true })).toBeVisible();
  await button(page, 'Remove the link').click();
  await field.fill('https://maps.app.goo.gl/AbC');
  await button(page, 'Open the menu').click();
  await expect(page.getByText('Photos: 1 from their website')).toBeVisible();
  await expect.poll(() => calls.search).toBe(3);
  expect(asked.slice(0, 3)).toEqual(['/api/place', '/api/read-link', '/api/photos']);
});

test('opens the delete button with a quick flick', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await expect(page.locator('html[data-move]')).toHaveCount(0);
  // Sent from inside the page, so a busy computer cannot make the flick slow.
  await button(page, /^Shakshuka/).evaluate((card) => {
    Element.prototype.setPointerCapture = () => {};
    const send = (type: string, clientX: number) =>
      card.dispatchEvent(
        new PointerEvent(type, { bubbles: true, isPrimary: true, clientX, clientY: 300 }),
      );
    send('pointerdown', 200);
    send('pointermove', 175);
    send('pointerup', 175);
  });
  await button(page, 'Delete Shakshuka').click();
  await expect(button(page, /^Shakshuka/)).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(button(page, /^Shakshuka/)).toBeVisible();
});

test('picks the name of a café from the saved ones', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.goto('/delivery');
  const field = page.getByLabel('Café name');
  await field.click();
  await button(page, 'Café Marlow').click();
  await expect(field).toHaveValue('Café Marlow');
  await expect(page.getByRole('group', { name: 'Saved cafés' })).toHaveCount(0);
  // Typing narrows the list, and a new name is fine too.
  await field.fill('marl');
  await page.screenshot({ path: 'test-results/cafes.png' });
  await expect(button(page, 'Café Marlow')).toBeVisible();
  await field.fill('Bar Pepe');
  await expect(button(page, 'Café Marlow')).toHaveCount(0);
  await page.getByLabel('Choose screenshots').setInputFiles(PICTURE);
  await expect(heading(page, 'Your menu is ready')).toBeVisible();
  await page.getByLabel('Name this café').click();
  await button(page, 'Café Marlow').click();
  await button(page, 'Open the menu').click();
  await expect(heading(page, 'Café Marlow')).toBeVisible();
});

test('checks and tidies the ingredients of an own meal', async ({ page }) => {
  await useServer(page);
  await openApp(page, '/add');
  await page.getByLabel('Name').fill('Tortilla');
  const field = page.getByLabel('Made with (optional)');
  await field.fill('123');
  await button(page, 'Save to Favourites').click();
  await expect(page.getByText('Write it in words')).toBeVisible();
  await expect(field).toBeFocused();
  await field.fill('HUEVOS,patatas\n- cebolla y sal,,');
  await page.getByLabel('Name').click();
  await expect(field).toHaveValue('Huevos, Patatas, Cebolla, Sal');
  await expect(page.getByText('Write it in words')).toHaveCount(0);
  await button(page, 'Save to Favourites').click();
  await button(page, 'Tortilla').click();
  await expect(page.getByRole('listitem')).toHaveText(['Huevos', 'Patatas', 'Cebolla', 'Sal']);
});

test('keeps several set menus and a normal menu apart, and edits all of them', async ({ page }) => {
  const set = (menu: string, price: string) => ({ type: 'set', set: { menu, price } });
  const item = (name: string, menu?: string, course?: number, section: string | null = null) => ({
    ...DISHES[1]!,
    name,
    section,
    price: menu ? null : '7,00 €',
    ...(menu && { menu, course }),
  });
  const [day, weekend] = ['Menú del día', 'Menú fin de semana'];
  await useServer(page, {
    menus: [
      [
        set(day, '14,50 €'),
        item('Lentejas', day, 1, 'Primeros'),
        item('Flan', day, 2, 'Postres'),
        set(weekend, '22 €'),
        { ...item('Entrecot', weekend, 1, 'Primeros'), price: 'Supl. 4 €' },
        item('Flan', weekend, 2, 'Postres'),
        item('Bravas', undefined, undefined, 'Raciones'),
        item('Flan', undefined, undefined, 'Raciones'),
      ],
    ],
  });
  await openApp(page);
  await scan(page);
  const menu = new URL(page.url()).pathname;
  await expect(heading(page, 'Set menus')).toBeVisible();
  await expect(button(page, /^Menú del día.*14,50 €/)).toBeVisible();
  await expect(button(page, /^Menú fin de semana.*22 €/)).toBeVisible();
  await expect(button(page, /^Flan/)).toHaveCount(1);

  // A normal dish moves into one of the set menus and takes over the heading there.
  await button(page, /^Bravas/).click();
  await button(page, 'Edit').click();
  await button(page, 'Menú fin de semana · 22 €').click();
  await expect(page.getByLabel('Section')).toHaveValue('Primeros');
  await button(page, 'Save changes').click();
  // The page before has to be there first, or the two moves get in each other's way.
  await expect(heading(page, 'Bravas')).toBeVisible();
  await page.goto(menu);
  await expect(button(page, /^Bravas/)).toHaveCount(0);
  await button(page, /^Menú fin de semana/).click();
  await expect(button(page, /^Entrecot.*\+4 € extra/)).toBeVisible();
  // Its normal price is no extra charge.
  await expect(button(page, /^Bravas/)).not.toContainText('7,00');
  await page.screenshot({ path: 'test-results/extra.png' });
  await button(page, /^Entrecot/).click();
  await expect(page.getByText('+4 € extra')).toBeVisible();
  await page.screenshot({ path: 'test-results/extra-dish.png' });
  await page.goto(menu);

  // The other set menu gets a new price and a new dish, and nothing else changes.
  await button(page, /^Menú del día/).click();
  await button(page, 'Add a dish').click();
  await page.getByLabel('Name').fill('Merluza');
  await expect(button(page, 'Menú del día · 14,50 €')).toHaveAttribute('aria-pressed', 'true');
  await button(page, '3').click();
  await button(page, 'Add to the menu').click();
  await expect(heading(page, 'Third course')).toBeVisible();
  await button(page, 'Edit set menu').click();
  await page.getByLabel('Price').fill('15');
  await button(page, 'Save changes').click();
  await expect(page.getByText(/^15.*€|^€.*15/)).toBeVisible();
  await page.goto(menu);
  await expect(button(page, /^Menú del día/)).toBeVisible();
  await expect(button(page, /^Menú fin de semana.*22 €/)).toBeVisible();

  // Deleting one leaves the other and the normal menu alone.
  await button(page, /^Menú del día/).click();
  await button(page, 'Edit set menu').click();
  await button(page, 'Delete set menu').click();
  await expect(button(page, /^Menú del día/)).toHaveCount(0);
  await expect(button(page, /^Menú fin de semana/)).toBeVisible();
  await expect(button(page, /^Flan/)).toHaveCount(1);
});

test('sends links to delivery apps to the screenshots', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await page.goto('/link');
  await page.getByLabel(/^Link to the menu/).fill('https://glovoapp.com/es/es/madrid/stores/bar');
  await button(page, 'Read this menu').click();
  await button(page, 'Use screenshots').click();
  await expect(heading(page, 'From Uber Eats or Glovo')).toBeVisible();
});

test('adds a page to a saved menu, reads it and uses the café’s link again', async ({ page }) => {
  const extra = { ...DISHES[1]!, name: 'Croquetas', section: 'Raciones' };
  await useServer(page, { menus: [DISHES, [DISHES[1]!, extra]] });
  const guests = await useGuests(page, [
    { dish: 1, review: review('one', 5, 'Shakshuka!'), url: 'https://photos.test/1.jpg' },
  ]);
  await openApp(page);
  await page.getByLabel('Upload').setInputFiles(PICTURE);
  await expect(heading(page, 'Your menu is ready')).toBeVisible();
  const field = page.getByLabel('Their website or Google Maps link');
  await field.fill('https://maps.app.goo.gl/AbC');
  await button(page, 'Open the menu').click();
  await expect(page.getByText('Photos: 1 from Google reviews. Reviews on 1 dish')).toBeVisible();
  expect(guests).toEqual({ place: 1, reviews: 1, match: 1 });

  await button(page, 'Edit menu').click();
  await page.getByLabel('Add a page').setInputFiles(PICTURE);
  // Only the new dish is listed, and the link is still there.
  await expect(heading(page, 'New dishes are in')).toBeVisible();
  await expect(page.getByText('1 dish added', { exact: true })).toBeVisible();
  await expect(button(page, /^Croquetas/)).toBeVisible();
  await expect(button(page, /^Shakshuka/)).toHaveCount(0);
  await expect(page.getByText('Google Maps', { exact: true })).toBeVisible();
  await button(page, 'Open the menu').click();
  await expect(button(page, /^Croquetas/)).toBeVisible();
  // The reviews are on the phone already, so only the matching runs again.
  await expect.poll(() => guests).toEqual({ place: 1, reviews: 1, match: 2 });
  // Back does not lead through the pages for editing again.
  await button(page, 'Back').click();
  await expect(heading(page, 'See it before you order it')).toBeVisible();
});

test('takes only the new page out again', async ({ page }) => {
  const extra = { ...DISHES[1]!, name: 'Croquetas' };
  await useServer(page, { menus: [DISHES, [extra]] });
  await openApp(page);
  await scan(page);
  await button(page, 'Edit menu').click();
  await page.getByLabel('Add a page').setInputFiles(PICTURE);
  await expect(button(page, /^Croquetas/)).toBeVisible();
  await button(page, 'Don’t keep the new pages').click();
  await expect(button(page, /^Shakshuka/)).toBeVisible();
  await expect(page.getByText('New pages not kept')).toBeVisible();
  await expect(button(page, /^Croquetas/)).toHaveCount(0);
});

test('shows a menu as a list or as a grid, and remembers it', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await button(page, 'As a grid').click();
  const [first, second] = [/^Tortitas/, /^Shakshuka/].map((name) => button(page, name));
  const top = async (card: typeof first) => (await card!.boundingBox())!.y;
  await expect.poll(async () => (await top(first)) - (await top(second))).toBe(0);
  await button(page, 'Save Shakshuka').click();
  await page.reload();
  await expect(button(page, 'As a list')).toBeVisible();
  await expect(button(page, 'Save Shakshuka')).toHaveAttribute('aria-pressed', 'true');
});

test('keeps ten set menus short, and edits each of them from one place', async ({ page }) => {
  const sets = Array.from({ length: 10 }, (_, index) => {
    const menu = `Menú ${index + 1}`;
    const item = { ...DISHES[1]!, name: `Plato ${index + 1}`, price: null, menu, course: 1 };
    return [{ type: 'set', set: { menu, price: `${index + 10} €` } }, item];
  });
  await useServer(page, { menus: [[...sets.flat(), ...DISHES]] });
  await openApp(page);
  await scan(page);
  // They share one line, so the first dish is on the screen right away.
  await expect(button(page, /^Menú \d/)).toHaveCount(10);
  await expect(button(page, /^Tortitas/)).toBeInViewport();
  await button(page, 'Edit menu').click();
  await button(page, /^Menú 7/).click();
  await page.getByLabel('Name').fill('Menú corto');
  await button(page, 'Save changes').click();
  await expect(button(page, /^Menú corto/)).toBeVisible();
});

test('asks where a meal was eaten, but not for home made food', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  await scan(page);
  await page.goto('/add');
  await page.getByLabel('Name').fill('Tarta');
  const where = page.getByLabel(/^Where did you eat it/);
  await expect(where).toHaveCount(0);
  await button(page, 'Sweet').click();
  await where.click();
  await expect(button(page, 'Café Marlow')).toBeVisible();
  await where.fill('Bar Nuevo');
  await button(page, 'Add “Bar Nuevo”').click();
  await button(page, 'Save to Favourites').click();
  await expect(page.getByText('Bar Nuevo')).toBeVisible();
  // The new place is offered the next time.
  await page.goto('/add');
  await button(page, 'Sweet').click();
  await where.click();
  await expect(button(page, 'Bar Nuevo')).toBeVisible();
});

test('lists only a few of many menus in Settings', async ({ page }) => {
  await useServer(page);
  await openApp(page);
  for (let index = 0; index < 5; index++) {
    await page.goto('/');
    await scan(page);
  }
  await page.goto('/settings');
  await expect(page.getByText('Café Marlow')).toHaveCount(3);
  await button(page, 'Show more').click();
  await expect(page.getByText('Café Marlow')).toHaveCount(5);
  await button(page, 'Show fewer').click();
  await expect(page.getByText('Café Marlow')).toHaveCount(3);
});
