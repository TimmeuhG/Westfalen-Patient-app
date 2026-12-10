import { expect, test } from '@playwright/test';

/** Overlijden melden door een naaste, met overlijdensakte. Fictieve gegevens. */

const PDF = { name: 'overlijdensakte.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 demo akte') };

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
});

test('overlijden melden: fouten, akte toevoegen, controleren, bevestiging en status', async ({ page }) => {
  await page.goto('/#/contact');
  await page.getByRole('link', { name: 'Overlijden melden' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overlijden melden' })).toBeVisible();
  await expect(page.getByText('Gecondoleerd met uw verlies')).toBeVisible();
  await expect(page.getByText('Johanna de Vries-Bakker')).toBeVisible();

  // Leeg versturen: duidelijke foutmeldingen, ook voor de ontbrekende akte
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByText('Vul de datum van overlijden in.')).toBeVisible();
  await expect(page.getByText('Kies wat uw relatie is.')).toBeVisible();
  await expect(page.getByText(/Voeg de overlijdensakte toe/)).toBeVisible();

  // Verkeerd bestandstype
  await page.locator('#certificate').setInputFiles({ name: 'akte.docx', mimeType: 'application/msword', buffer: Buffer.from('x') });
  await expect(page.getByText(/Kies een pdf of een foto/)).toBeVisible();

  await page.getByLabel('Datum van overlijden').fill('2026-12-01');
  await page.getByLabel('Uw naam').fill('Pieter de Vries');
  await page.getByLabel('Zoon of dochter').check();
  await page.getByLabel('Uw telefoonnummer').fill('06 98765432');
  await page.locator('#certificate').setInputFiles(PDF);
  await expect(page.getByText('overlijdensakte.pdf')).toBeVisible();
  await page.getByRole('button', { name: 'Verder' }).click();

  const summary = page.getByRole('region', { name: 'Controleer en verstuur' });
  await expect(summary).toContainText('Pieter de Vries, zoon of dochter');
  await expect(summary).toContainText('overlijdensakte.pdf');
  await expect(summary).toContainText('Bel mij om een moment af te spreken');
  await page.getByRole('button', { name: 'Melding versturen' }).click();

  await expect(page.getByText('Wij hebben uw melding ontvangen')).toBeVisible();
  await expect(page.getByText(/OV-\d{4}-\d{4}/)).toBeVisible();
  await expect(page.getByText(/Wij bellen u op 06 98765432/)).toBeVisible();

  // Na herladen: status in plaats van een nieuw formulier
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Melding van overlijden' })).toBeVisible();
  await expect(page.getByText('Ontvangen', { exact: true })).toBeVisible();
  await page.goto('/#/contact');
  await expect(page.getByRole('link', { name: 'Status bekijken' })).toBeVisible();
});

test('overlijden melden is ook vanuit het profiel te vinden', async ({ page }) => {
  await page.goto('/#/profiel');
  await page.getByRole('link', { name: 'Overlijden melden' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overlijden melden' })).toBeVisible();
});
