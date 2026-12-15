import { expect, test } from '@playwright/test';

/** AI-functies: assistent "Vraag het Westfalen", slim contactformulier en accessoire-advies. */

test('assistent beantwoordt vragen met de eigen gegevens', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Vraag het Westfalen/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Vraag het Westfalen' })).toBeVisible();

  const chat = page.getByRole('region', { name: 'Gesprek met de assistent' });
  await page.getByRole('button', { name: 'Wanneer komt mijn zuurstof?' }).click();
  await expect(chat).toContainText('Uw volgende zuurstoflevering is');
  await expect(chat).toContainText('tussen 08.00 en 12.00 uur');

  await page.getByLabel('Uw vraag').fill('Wanneer komt de monteur?');
  await page.getByRole('button', { name: 'Vraag stellen' }).click();
  await expect(chat).toContainText('De monteur komt');
  await expect(chat.getByRole('link', { name: /Bekijk het bezoek/ })).toBeVisible();

  await page.getByLabel('Uw vraag').fill('Mijn neus is zo droog');
  await page.getByRole('button', { name: 'Vraag stellen' }).click();
  await expect(chat).toContainText('Ik begrijp dat uw neus of keel is droog');
  await chat.getByRole('link', { name: /Bevochtiger/ }).click();
  await expect(page).toHaveURL(/accessoires\?apparaat=.*kies=acc-bevochtiger/);
  await expect(page.getByRole('group', { name: 'Bevochtiger' }).locator('output')).toHaveText('1');

  // Gesprek blijft bewaard
  await page.goto('/#/assistent');
  await expect(page.getByRole('region', { name: 'Gesprek met de assistent' })).toContainText('Mijn neus is zo droog');
});

test('assistent verwijst bij nood naar 112 en bij storing naar de spoedlijn', async ({ page }) => {
  await page.goto('/#/assistent');
  const chat = page.getByRole('region', { name: 'Gesprek met de assistent' });
  await page.getByLabel('Uw vraag').fill('Ik krijg geen lucht en heb pijn op de borst');
  await page.getByRole('button', { name: 'Vraag stellen' }).click();
  await expect(chat.getByRole('link', { name: 'Bel 112' })).toHaveAttribute('href', 'tel:112');

  await page.getByLabel('Uw vraag').fill('Mijn apparaat piept');
  await page.getByRole('button', { name: 'Vraag stellen' }).click();
  await expect(chat).toContainText('stekker');
  await expect(chat.getByRole('link', { name: /Bel 0800 123 45 67/ }).last()).toBeVisible();
});

test('slim contactformulier kiest onderwerp en urgentie', async ({ page }) => {
  await page.goto('/#/contact');
  await page.getByLabel('Uw vraag').fill('Mijn concentrator piept de hele tijd');
  await expect(page.getByRole('radio', { name: 'Apparatuur' })).toBeChecked();
  await expect(page.getByText('Automatisch gekozen op basis van uw vraag')).toBeVisible();
  await expect(page.getByText('Dit kan beter niet wachten')).toBeVisible();

  // Patiënt kiest zelf: de assistent overschrijft dat niet meer
  await page.getByRole('radio', { name: 'Onderhoud' }).check();
  await page.getByLabel('Uw vraag').fill('Mijn concentrator piept nog steeds');
  await expect(page.getByRole('radio', { name: 'Onderhoud' })).toBeChecked();

  await page.getByRole('button', { name: 'Vraag versturen' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'wij hebben uw vraag ontvangen' })).toContainText('met voorrang');
  await page.reload();
  const sent = page.getByRole('region', { name: 'Uw verstuurde vragen' });
  await expect(sent).toContainText('Voorrang');

  await page.getByLabel('Uw vraag').fill('Er is brand bij het apparaat');
  await expect(page.getByRole('link', { name: 'Bel 112' })).toBeVisible();

  await page.getByLabel('Uw vraag').fill('Kan ik een nieuwe neusbril krijgen?');
  await expect(page.getByRole('radio', { name: 'Accessoires' })).toBeChecked();
  await expect(page.getByText('Dit kan wachten')).toBeVisible();
});

test('accessoire-advies op basis van een klacht', async ({ page }) => {
  await page.goto('/#/accessoires');
  await page.getByRole('button', { name: /Weet u niet wat u nodig heeft/ }).click();
  await page.getByLabel('Wat merkt u, of wat wilt u kunnen?').fill('De slang is te kort om naar de keuken te lopen');
  await page.getByRole('button', { name: 'Geef advies' }).click();
  const advice = page.getByRole('status', { name: 'Advies' });
  await expect(advice).toContainText('Zuurstofslang 12 meter');
  await expect(advice).toContainText('Draaiconnector');
  await advice.getByRole('button', { name: 'Kies Zuurstofslang 12 meter' }).click();
  await expect(page.getByRole('group', { name: 'Zuurstofslang 12 meter' }).locator('output')).toHaveText('1');

  await page.getByLabel('Wat merkt u, of wat wilt u kunnen?').fill('Ik wil mijn handen vrij hebben bij het wandelen');
  await page.getByRole('button', { name: 'Geef advies' }).click();
  await expect(page.getByRole('status', { name: 'Advies' })).toContainText('Rugzak');
  await expect(page.getByRole('status', { name: 'Advies' })).toContainText('mobiele zuurstofconcentrator');
});

test('voorleestekst klinkt natuurlijk: tijden en nummers uitgeschreven', async ({ page }) => {
  await page.goto('/#/assistent');
  const out = await page.evaluate(async () => {
    const m = await import('/src/assistant/speech.ts');
    return [
      m.toSpeech('Uw volgende zuurstoflevering is morgen, tussen 08.00 en 12.00 uur.'),
      m.toSpeech('De monteur komt verwacht tussen 10.30 en 12.00 uur.'),
      m.toSpeech('U kunt ons bellen op 0800 123 45 67.'),
      m.toSpeech('Bel direct 112.'),
    ];
  });
  expect(out[0]).toContain('tussen acht en twaalf uur');
  expect(out[1]).toContain('tussen half elf en twaalf uur');
  expect(out[2]).toContain('nul achthonderd, 1 2 3, 4 5, 6 7');
  expect(out[3]).toContain('één één twee');
});
