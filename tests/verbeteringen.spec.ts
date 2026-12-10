import { expect, test, type Page } from '@playwright/test';

/**
 * Verbeteringen na de vergelijking met andere leveranciers:
 * foto meesturen, "Hoe was het bezoek?", uitleg per apparaat en terugbelverzoek.
 */

// Kleine geldige PNG (8x8 px) als testfoto
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC',
  'base64',
);
const photo = { name: 'teller.png', mimeType: 'image/png', buffer: PNG };

const nav = (page: Page) => page.getByRole('navigation', { name: 'Hoofdmenu' });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
});

test('tellerstand met foto van het display', async ({ page }) => {
  await page.goto('/#/tellerstand');
  await page.getByRole('link', { name: /Stationaire zuurstofconcentrator/ }).click();
  await page.getByLabel('Huidige tellerstand').fill('12600');
  await page.locator('#meterPhoto').setInputFiles(photo);
  await expect(page.getByRole('img', { name: 'Uw foto' })).toBeVisible();
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByRole('img', { name: 'Uw foto van het display' })).toBeVisible();
  await page.getByRole('button', { name: 'Tellerstand versturen' }).click();
  await expect(page.getByText('Uw tellerstand is ontvangen')).toBeVisible();
  await expect(page.getByText('Meegestuurd')).toBeVisible();
  await expect(page.getByText(/met foto/)).toBeVisible();
});

test('foto is niet verplicht en kan weer worden verwijderd', async ({ page }) => {
  await page.goto('/#/tellerstand');
  await page.getByRole('link', { name: /Stationaire zuurstofconcentrator/ }).click();
  await page.locator('#meterPhoto').setInputFiles(photo);
  await page.getByRole('button', { name: 'Foto verwijderen' }).click();
  await expect(page.getByRole('button', { name: 'Foto maken of kiezen' })).toBeVisible();
  await page.getByLabel('Huidige tellerstand').fill('12600');
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByText('Geen foto')).toBeVisible();
});

test('hoe was het bezoek: smiley kiezen op het startscherm en bedankt', async ({ page }) => {
  const card = page.getByRole('region', { name: 'Hoe was het bezoek?' });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Gaat wel' }).click();
  await expect(card.getByRole('button', { name: 'Gaat wel' })).toHaveAttribute('aria-pressed', 'true');
  await card.getByLabel(/Wat kan beter/).fill('De monteur was later dan het tijdvak.');
  await card.getByRole('button', { name: 'Reactie versturen' }).click();
  await expect(page.getByText('Bedankt voor uw reactie')).toBeVisible();

  // Na herladen vraagt het startscherm het niet opnieuw; het bezoek toont de reactie.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
  await expect(page.getByRole('region', { name: 'Hoe was het bezoek?' })).toHaveCount(0);
  await page.goto('/#/afspraken/apt-mon-0');
  await expect(page.getByText('Bedankt voor uw reactie')).toBeVisible();
  await expect(page.getByText('Gaat wel', { exact: true })).toBeVisible();
});

test('uitleg per apparaat', async ({ page }) => {
  await nav(page).getByRole('link', { name: 'Mijn apparatuur' }).click();
  await page.getByText('Uitleg bij dit apparaat').first().click();
  await expect(page.getByRole('heading', { name: 'Een goede plek' })).toBeVisible();
  await page.getByText('Uitleg bij dit apparaat').nth(1).click();
  await expect(page.getByRole('heading', { name: 'Accu opladen' })).toBeVisible();
});

test('terugbelverzoek met voorkeur voor ochtend of middag', async ({ page }) => {
  await page.goto('/#/contact');
  await page.getByRole('button', { name: 'Bel mij terug' }).click();
  const phone = page.getByLabel('Op welk nummer kunnen wij u bellen?');
  await expect(phone).not.toHaveValue('');
  await phone.fill('12');
  await page.getByLabel(/Middag/).check();
  await page.getByRole('button', { name: 'Verstuur terugbelverzoek' }).click();
  await expect(page.getByText(/geldig telefoonnummer/)).toBeVisible();
  await phone.fill('06 12345678');
  await page.getByRole('button', { name: 'Verstuur terugbelverzoek' }).click();
  await expect(page.getByText('Wij bellen u terug')).toBeVisible();
  await expect(page.getByText(/'s middags/)).toBeVisible();
  await page.reload();
  await expect(page.getByText('Wij bellen u terug')).toBeVisible();
});

test('vraag stellen met foto', async ({ page }) => {
  await page.goto('/#/contact');
  await page.getByLabel('Apparatuur').check();
  await page.getByLabel('Uw vraag').fill('Er brandt een oranje lampje op mijn apparaat.');
  await page.locator('#questionPhoto').setInputFiles(photo);
  await page.getByRole('button', { name: 'Vraag versturen' }).click();
  await expect(page.getByText('Bedankt, wij hebben uw vraag ontvangen')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Meegestuurde foto' })).toBeVisible();
});
