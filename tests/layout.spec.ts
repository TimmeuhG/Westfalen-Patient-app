import { expect, test } from '@playwright/test';

/** Controleert dat de app op elk schermformaat bruikbaar is (geen horizontaal scrollen, navigatie zichtbaar). */
const routes = ['/', '/#/afspraken', '/#/apparatuur', '/#/accessoires', '/#/contact', '/#/assistent', '/#/profiel'];

for (const route of routes) {
  test(`layout ${route}`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Hoofdmenu' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.locator('.loading')).toHaveCount(0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('schakelaar tussen app- en portaalweergave op een groot scherm', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'alleen op desktop');
  await page.goto('/');
  const sw = page.getByRole('group', { name: 'Weergave voor de demo' });
  await expect(sw.getByRole('button', { name: 'App' })).toHaveAttribute('aria-pressed', 'true');
  const appBox = await page.locator('.app').boundingBox();
  expect(appBox!.width).toBeLessThan(500);

  await sw.getByRole('button', { name: 'Portaal' }).click();
  await expect(sw.getByRole('button', { name: 'Portaal' })).toHaveAttribute('aria-pressed', 'true');
  expect((await page.locator('.app').boundingBox())!.width).toBeGreaterThan(1000);

  await page.reload();
  await expect(sw.getByRole('button', { name: 'Portaal' })).toHaveAttribute('aria-pressed', 'true');
});

test('installeerbaar als app (manifest en icoon)', async ({ page, request }, info) => {
  test.skip(info.project.name !== 'mobiel', 'eenmaal is genoeg');
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const res = await request.get(`/${href}`);
  const manifest = await res.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
  expect((await request.get('/icons/icon-512.png')).ok()).toBe(true);
});
