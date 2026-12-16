import { expect, test } from '@playwright/test';

/** De pitch-demo klikt zelf door de app: inloggen, tellerstand, accessoires, assistent, contact. */
test('pitch-demo speelt van begin tot eind af', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/#/pitch');
  await page.getByRole('button', { name: 'Start de pitch-demo' }).click();

  const caption = page.locator('.pitch-caption');
  await expect(caption).toContainText('achtenzeventig');
  await expect(page.locator('.home-header')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('#hours')).toHaveValue('12650', { timeout: 60_000 });
  await expect(page.locator('.chat .chat-product').first()).toBeVisible({ timeout: 90_000 });
  await expect(page.locator('.chat a[href="tel:112"]').first()).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('.notice-success')).toContainText('voorrang', { timeout: 60_000 });
  await expect(page.getByRole('dialog', { name: 'Einde van de pitch-demo' })).toBeVisible({ timeout: 60_000 });
  expect(errors.filter((e) => e.includes('Pitch-demo'))).toEqual([]);

  // Instellingen van de presentator zijn teruggezet; zelf rondkijken sluit de demo.
  await page.getByRole('button', { name: 'Zelf rondkijken' }).click();
  await expect(page.locator('.pitch-layer')).toHaveCount(0);
});

test('pitch-demo is te stoppen', async ({ page }) => {
  await page.goto('/#/pitch');
  await page.getByRole('button', { name: 'Start de pitch-demo' }).click();
  await expect(page.locator('.pitch-bar')).toBeVisible();
  await page.getByRole('button', { name: 'Stoppen' }).click();
  await expect(page.locator('.pitch-layer')).toHaveCount(0);
});
