import { expect, test } from '@playwright/test';

/** Controleert dat de app op elk schermformaat bruikbaar is (geen horizontaal scrollen, navigatie zichtbaar). */
const routes = ['/', '/#/afspraken', '/#/apparatuur', '/#/accessoires', '/#/contact', '/#/profiel'];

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
