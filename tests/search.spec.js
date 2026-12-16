const { test, expect } = require('@playwright/test');

const smoothies = ['Basil Smoothie', 'Green Smoothie'];
const quince = ['Quince Juice (1000ml)'];

test.beforeEach(async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Close Welcome Banner' }).click();
  await page.getByRole('button', { name: 'dismiss cookie message' }).click();
  await expect(page.getByRole('status')).toHaveText('1 – 15 of 46');
});

async function openSearch(page) {
  await page.getByRole('button', { name: 'Open search' }).click();
  return page.locator('#searchQuery').getByRole('textbox');
}

async function submit(input, query) {
  await input.fill(query);
  await input.press('Enter');
}

async function expectResults(page, query, names) {
  const main = page.getByRole('main');
  await expect(main.locator('#searchValue')).toHaveText(query);
  await expect(main.getByRole('status')).toHaveText(`1 – ${names.length} of ${names.length}`);

  const products = main.getByRole('article');
  await expect(products).toHaveCount(names.length);
  for (const name of names) {
    await expect(products.getByText(name, { exact: true })).toBeVisible();
  }
}

test('S2-01 Черновик запроса не меняет выдачу до Enter', async ({ page }) => {
  const input = await openSearch(page);
  await submit(input, 'Smoothie');
  await expectResults(page, 'Smoothie', smoothies);

  await input.fill('Quince');
  await input.press('Tab');
  await expect(input).not.toBeFocused();
  await expect(input).toHaveValue('Quince');
  await expect(page).toHaveURL(/#\/search\?q=Smoothie$/);
  await expectResults(page, 'Smoothie', smoothies);

  await input.click();
  await input.press('Enter');
  await expectResults(page, 'Quince', quince);
});

test('S2-02 Пробелы по краям запроса не мешают найти товар', async ({ page }) => {
  const input = await openSearch(page);
  await submit(input, '  Quince  ');
  await expectResults(page, 'Quince', quince);
});

test('S2-03 Амперсанд передаётся как один символ запроса', async ({ page }) => {
  const input = await openSearch(page);
  await submit(input, '&');
  await expect(page).toHaveURL(/#\/search\?q=%26$/);
  await expectResults(page, '&', ['Strawberry Juice (500ml)']);
});

test('S2-04 По фразе в кавычках виден распроданный товар', async ({ page }) => {
  const input = await openSearch(page);
  const phrase = '"King of the Hill"';
  await submit(input, phrase);
  await expectResults(page, phrase, ['OWASP Juice Shop "King of the Hill" Facemask']);
  await expect(page.getByRole('article').getByText('Sold Out')).toBeVisible();
});

test('S2-05 Поиск по году дизайна не возвращает удалённую наклейку', async ({ page }) => {
  const input = await openSearch(page);
  await submit(input, '2015/2016');
  await expect(page.locator('#searchValue')).toHaveText('2015/2016');
  await expect(page.getByText('No results found', { exact: true })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('status')).toHaveText('0 of 0');
});

test('S2-06 Поиск со второй страницы каталога начинается с первого совпадения', async ({ page }) => {
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.getByRole('status')).toHaveText('16 – 30 of 46');

  const input = await openSearch(page);
  await submit(input, '16pcs');
  await expectResults(page, '16pcs', [
    'OWASP Juice Shop Iron-Ons (16pcs)',
    'OWASP Juice Shop Magnets (16pcs)',
    'OWASP Juice Shop Temporary Tattoos (16pcs)',
  ]);
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
});

test('S2-07 Назад и Вперёд восстанавливают выдачу из истории', async ({ page }) => {
  const input = await openSearch(page);
  const tower = ['OWASP Juice Shop LEGO™ Tower'];
  await submit(input, 'LEGO™');
  await expectResults(page, 'LEGO™', tower);
  await submit(input, 'Quince');
  await expectResults(page, 'Quince', quince);

  await page.goBack();
  await expect(page).toHaveURL(/#\/search\?q=LEGO%E2%84%A2$/);
  await expectResults(page, 'LEGO™', tower);
  await page.goForward();
  await expect(page).toHaveURL(/#\/search\?q=Quince$/);
  await expectResults(page, 'Quince', quince);
});

test('S2-08 Гость может искать товары со страницы входа', async ({ page }) => {
  await page.getByRole('button', { name: 'Show/hide account menu' }).click();
  await page.getByRole('menuitem', { name: 'Go to login page' }).click();
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();

  const input = await openSearch(page);
  await submit(input, 'Ladders');
  await expect(page).toHaveURL(/#\/search\?q=Ladders$/);
  await expectResults(page, 'Ladders', [
    'OWASP Snakes and Ladders - Mobile Apps',
    'OWASP Snakes and Ladders - Web Applications',
  ]);
});
