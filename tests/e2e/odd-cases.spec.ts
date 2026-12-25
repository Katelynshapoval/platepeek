import { expect, test, type Page } from '@playwright/test';
import { DISHES, openApp, PICTURE, scan, useServer } from './helpers';

const upload = (page: Page, files: string | string[] = PICTURE) =>
  page.getByLabel('Upload').setInputFiles(files);
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });
const toast = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text });

// Makes every change to the saved data fail, as on a phone without any space.
const fillPhone = (page: Page) =>
  page.evaluate(() => {
    const fail = () => {
      throw new DOMException('Full', 'QuotaExceededError');
    };
    IDBObjectStore.prototype.put = fail;
    IDBObjectStore.prototype.add = fail;
    IDBCursor.prototype.update = fail;
  });

test.describe('toasts', () => {
  test('a heart can be undone from the toast', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    const heart = button(page, 'Save Shakshuka');
    await heart.click();
    await expect(toast(page, 'Saved to Favourites')).toBeVisible();
    await heart.click();
    await expect(toast(page, 'Removed from Favourites')).toBeVisible();
    await button(page, 'Undo').click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await expect(button(page, 'Undo')).toHaveCount(0);
  });

  test('shows after notes, edits, removing and deleting, then goes away', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await button(page, /^Shakshuka/).click();
    await button(page, 'Add a note').click();
    await page.getByLabel('What did you think?').fill('Good');
    await button(page, 'Save note').click();
    await expect(toast(page, 'Note saved')).toBeVisible();
    await button(page, /^My note/).click();
    await button(page, 'Delete note').click();
    await button(page, 'Delete').click();
    await expect(toast(page, 'Note deleted')).toBeVisible();
    await expect(button(page, 'Add a note')).toBeVisible();
    await button(page, 'Edit').click();
    await page.getByLabel('Price').fill('€1');
    await page.getByLabel('Price').press('Enter');
    await expect(toast(page, 'Changes saved')).toBeVisible();
    await button(page, 'Edit').click();
    await button(page, 'Remove dish').click();
    await button(page, 'Remove').click();
    await expect(toast(page, 'Dish removed')).toBeVisible();
    await button(page, 'Edit menu').click();
    await button(page, 'Delete this menu').click();
    await button(page, 'Delete').click();
    await expect(toast(page, 'Menu deleted')).toBeVisible();
    // Messages that can be undone stay for six seconds.
    await expect(toast(page, 'Menu deleted')).toHaveCount(0, { timeout: 9_000 });
  });

  test('never blocks the buttons underneath', async ({ page }) => {
    await useServer(page);
    await openApp(page, '/add');
    await page.getByLabel('Name').fill('Pancakes');
    await button(page, 'Save to Favourites').click();
    await expect(toast(page, 'Saved to Favourites')).toBeVisible();
    await page.getByRole('link', { name: 'Scan' }).click();
    await button(page, 'Add a meal').click();
    await expect(heading(page, 'Add a meal')).toBeVisible();
  });
});

test.describe('double taps', () => {
  test('saving twice goes back only once', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await button(page, /^Shakshuka/).dblclick();
    await expect(heading(page, 'Shakshuka')).toBeVisible();
    await button(page, 'Edit').click();
    await page.getByLabel('Price').fill('€1');
    await button(page, 'Save changes').dblclick();
    await expect(page.getByText('€1 at Café Marlow')).toBeVisible();
    await page.waitForTimeout(600);
    await expect(heading(page, 'Shakshuka')).toBeVisible();
    await button(page, 'Back').dblclick();
    await page.waitForTimeout(600);
    await expect(heading(page, 'Café Marlow')).toBeVisible();
  });

  test('a typed dish and an own meal are saved only once', async ({ page }) => {
    await useServer(page);
    await openApp(page, '/type');
    await page.getByLabel('Name on the menu').fill('Ramen');
    await page.getByLabel('Name on the menu').press('Enter');
    await button(page, 'Save to Favourites').dblclick();
    await expect(page.getByRole('heading', { name: 'Ramen' })).toHaveCount(1);
    await button(page, 'Add a meal').click();
    await page.getByLabel('Name').fill('Soup');
    await button(page, 'Save to Favourites').dblclick();
    await expect(page.getByRole('heading', { name: 'Soup' })).toHaveCount(1);
  });
});

test.describe('a full phone', () => {
  test('is explained before a menu is saved', async ({ page }) => {
    await useServer(page);
    await page.addInitScript(() => {
      navigator.storage.estimate = async () => ({ quota: 1e9, usage: 1e9 });
    });
    await openApp(page);
    await upload(page);
    await expect(heading(page, 'Your phone is almost full')).toBeVisible();
    await button(page, 'Choose a menu to delete').click();
    await expect(heading(page, 'No menus yet')).toBeVisible();
  });

  test('never loses what was typed when saving fails', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await button(page, /^Shakshuka/).click();
    await button(page, 'Add a note').click();
    await fillPhone(page);
    await page.getByLabel('What did you think?').fill('A long story');
    await button(page, 'Save note').click();
    await expect(toast(page, 'That couldn’t be saved')).toBeVisible();
    await expect(page.getByLabel('What did you think?')).toHaveValue('A long story');
  });

  test('keeps a filled-in meal when saving fails', async ({ page }) => {
    await useServer(page);
    await openApp(page, '/add');
    await page.getByLabel('Name').fill('Pancakes');
    await fillPhone(page);
    await button(page, 'Save to Favourites').click();
    await expect(heading(page, 'Your phone is almost full')).toBeVisible();
    await button(page, 'Try again').click();
    await expect(page.getByLabel('Name')).toHaveValue('Pancakes');
  });
});

test.describe('scanning', () => {
  test('keeps the old pictures when a retake does not open', async ({ page }) => {
    await useServer(page, { menus: [{ code: 'unreadable' }, DISHES] });
    await openApp(page);
    await upload(page);
    await expect(heading(page, 'I can’t read this one')).toBeVisible();
    await page.getByLabel('Take another photo').setInputFiles('package.json');
    await expect(heading(page, 'That picture didn’t open')).toBeVisible();
    await button(page, 'Try again').click();
    await expect(heading(page, 'I can’t read this one')).toBeVisible();
    await page.getByLabel('Take another photo').setInputFiles(PICTURE);
    await expect(page.getByText('4 dishes found')).toBeVisible();
    await button(page, 'Open the menu').click();
    await button(page, 'Edit menu').click();
    await expect(page.getByRole('figure')).toHaveCount(1);
  });

  test('can stop halfway, and carries on after the app was closed', async ({ page }) => {
    await useServer(page);
    let hang = true;
    let reads = 0;
    await page.route('**/api/read-menu', async (route) => {
      // The second page never answers until the app is opened again.
      if (++reads === 2 && hang) return;
      await route.fallback();
    });
    await openApp(page);
    await upload(page, [PICTURE, PICTURE]);
    await expect(page.getByText('4 dishes found so far')).toBeVisible();
    hang = false;
    await page.reload();
    await expect(heading(page, 'Your menu is ready')).toBeVisible();
    hang = true;
    reads = 1;
    await page.getByLabel('Add a page').setInputFiles(PICTURE);
    await button(page, 'Stop here').click();
    await expect(heading(page, 'Café Marlow')).toBeVisible();
    await page.goto('/menus');
    await expect(page.getByText('4 dishes')).toBeVisible();
    await expect(page.getByText('not finished reading')).toHaveCount(0);
  });

  test('leaves no empty menu behind after stopping at once', async ({ page }) => {
    await useServer(page);
    await page.route('**/api/read-menu', () => {});
    await openApp(page);
    await upload(page);
    await button(page, 'Stop here').click();
    await expect(heading(page, 'See it before you order it')).toBeVisible();
    await page.goto('/menus');
    await expect(heading(page, 'No menus yet')).toBeVisible();
  });

  test('looks for photos again when the connection is back', async ({ page, context }) => {
    await useServer(page);
    await page.route('**/api/photos', (route) => route.abort());
    await openApp(page);
    await scan(page);
    await expect(button(page, /Shakshuka.*Find a photo/)).toBeVisible();
    await page.unroute('**/api/photos');
    await useServer(page);
    await context.setOffline(true);
    await context.setOffline(false);
    await expect(page.locator('main img').first()).toBeVisible();
  });

  test('shows code in a menu as plain text', async ({ page }) => {
    const name = '<img src=x onerror=alert(1)>';
    page.on('dialog', () => {
      throw new Error('Code from a menu was run');
    });
    await useServer(page, { menus: [[{ ...DISHES[1]!, name }]] });
    await openApp(page);
    await scan(page);
    await expect(page.getByText(name)).toBeVisible();
  });
});

test.describe('getting around', () => {
  test('goes somewhere useful from an old or wrong address', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    for (const [path, title] of [
      ['/menu/gone', 'No menus yet'],
      ['/menu/gone/edit', 'No menus yet'],
      ['/dish/gone', 'Nothing saved yet'],
      ['/dish/gone/photos', 'Nothing saved yet'],
      ['/scan/gone', 'See it before you order it'],
      ['/nothing/here', 'See it before you order it'],
    ] as const) {
      await page.goto(path);
      await expect(heading(page, title), path).toBeVisible();
    }
  });

  test('never gets stuck on a deleted dish when going back', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await button(page, /^Shakshuka/).click();
    await button(page, 'Edit').click();
    await button(page, 'Remove dish').click();
    await button(page, 'Remove').click();
    await expect(heading(page, 'Café Marlow')).toBeVisible();
    await button(page, 'Back').click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await button(page, 'Back')
      .click({ timeout: 2000 })
      .catch(() => {});
    await expect(page.getByRole('navigation')).toBeVisible();
  });

  test('works with the keyboard', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await button(page, 'Edit menu').click();
    await button(page, 'Delete this menu').press('Enter');
    await expect(page.getByRole('alertdialog')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(button(page, 'Delete this menu')).toBeVisible();
  });

  test('shows a way out when something unexpected breaks', async ({ page }) => {
    await useServer(page);
    await openApp(page, '/menus');
    await page.evaluate(
      () =>
        new Promise<void>((done) => {
          const open = indexedDB.open('platepeek');
          open.onsuccess = () => {
            const store = open.result.transaction('dishes', 'readwrite').objectStore('dishes');
            store.put({ id: 'broken', menuId: '', saved: 1 }).onsuccess = () => done();
          };
        }),
    );
    await page.goto('/dish/broken');
    await expect(heading(page, 'Something went wrong')).toBeVisible();
    await button(page, 'Open PlatePeek again').click();
    await expect(heading(page, 'See it before you order it')).toBeVisible();
  });
});

test.describe('first visit and settings', () => {
  test('offers to install once, with the window from the phone', async ({ page }) => {
    await useServer(page);
    await page.goto('/');
    await button(page, 'English').click();
    await expect(heading(page, 'Put it on your phone')).toBeVisible();
    await page.evaluate(() => {
      const event = Object.assign(new Event('beforeinstallprompt'), {
        prompt: async () => void (document.title = 'Asked'),
      });
      window.dispatchEvent(event);
    });
    await button(page, 'Add to my phone').click();
    await expect(heading(page, 'See it before you order it')).toBeVisible();
    await page.reload();
    await expect(heading(page, 'See it before you order it')).toBeVisible();
  });

  test('shows costs, also when the server cannot be asked', async ({ page }) => {
    await useServer(page);
    await openApp(page);
    await scan(page);
    await page.goto('/settings');
    await expect(page.getByText('AI credit left')).toBeVisible();
    await expect(page.getByText('2,384 left')).toBeVisible();
    await expect(page.getByText('Today, 1 page')).toBeVisible();
    await page.route('**/api/usage', (route) =>
      route.fulfill({ status: 401, json: { code: 'no-access' } }),
    );
    await page.reload();
    await expect(page.getByText('Your private link no longer works.')).toBeVisible();
    await button(page, 'Change').click();
    await page.getByLabel('Paste your link').fill('n'.repeat(43));
    await page.unroute('**/api/usage');
    await useServer(page);
    await button(page, 'Link this phone').click();
    await expect(page.getByText('$4.86')).toBeVisible();
  });
});
