import { expect, test } from '@playwright/test';

test.use({ storageState: { cookies: [], origins: [] } });

test('demo-inlog: geen invoervelden voor inloggegevens, inloggen en uitloggen', async ({ page }) => {
  await page.goto('/#/afspraken');
  await expect(page).toHaveURL(/#\/inloggen$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welkom bij Mijn zuurstofzorg');
  await expect(page.getByText('Demo · fictieve gegevens')).toBeVisible();
  // Bewust geen velden voor e-mailadres of wachtwoord
  await expect(page.locator('input')).toHaveCount(0);

  await page.getByRole('button', { name: 'Account aanmaken' }).click();
  await expect(page.getByText(/In deze demo maakt u geen account aan/)).toBeVisible();

  await page.getByRole('button', { name: 'Inloggen als demopatiënt' }).click();
  // Na de welkomstvideo (of direct, als de browser die niet kan afspelen) opent de app
  await expect(page).toHaveURL(/#\/afspraken$/, { timeout: 15000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Afspraken' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Afspraken' })).toBeVisible();

  await page.goto('/#/profiel');
  await page.getByRole('button', { name: 'Uitloggen' }).click();
  await expect(page).toHaveURL(/#\/inloggen$/);
  await page.goto('/');
  await expect(page).toHaveURL(/#\/inloggen$/);
});

test('welkomstvideo na inloggen is over te slaan', async ({ page }) => {
  // Video laadt traag: de video blijft in beeld tot de patiënt overslaat
  await page.route('**/video/inloggen.mp4', () => new Promise(() => undefined));
  await page.goto('/#/inloggen');
  await page.getByRole('button', { name: 'Inloggen als demopatiënt' }).click();
  const intro = page.getByRole('dialog', { name: 'Welkom bij Mijn zuurstofzorg' });
  await expect(intro).toBeVisible();
  await intro.getByRole('button', { name: 'Overslaan' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
});
