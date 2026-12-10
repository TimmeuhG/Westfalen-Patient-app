import { expect, test, type Page } from '@playwright/test';

/**
 * Kernflows op mobiel formaat: kan de patiënt zelfstandig
 * 1) een afspraak bekijken, 2) een tellerstand versturen, 3) een accessoire aanvragen,
 * 4) een vraag stellen en 5) een adreswijziging doorgeven?
 * Elke test start met een lege browseropslag, dus met de beginsituatie van de demo.
 */

const nav = (page: Page) => page.getByRole('navigation', { name: 'Hoofdmenu' });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
});

test('1. afspraak bekijken', async ({ page }) => {
  // Startscherm: eerstvolgend monteursbezoek en levering
  const visit = page.getByRole('region', { name: 'Eerstvolgend monteursbezoek' });
  await expect(visit).toContainText('Onderhoud');
  await expect(visit).toContainText('verwacht tussen 10.00 en 12.00 uur');
  const delivery = page.getByRole('article', { name: 'Zuurstoflevering' });
  await expect(delivery).toContainText('Tussen 08.00 en 12.00 uur');

  // Vaste navigatie onderaan met vier items
  for (const label of ['Start', 'Afspraken', 'Apparatuur', 'Profiel'])
    await expect(nav(page).getByRole('link', { name: label })).toBeVisible();

  await nav(page).getByRole('link', { name: 'Afspraken' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Afspraken' })).toBeVisible();
  const deliveries = page.getByRole('region', { name: 'Zuurstofleveringen' });
  const past = deliveries.getByRole('article').filter({ hasText: 'Afgerond' }).first();
  await expect(past).toContainText('Plaatsgevonden');
  await expect(past).toContainText('om 14.37 uur');
});

test('3. accessoire aanvragen', async ({ page }) => {
  await page.getByRole('link', { name: /Accessoires bestellen/ }).click();
  await expect(page.getByRole('heading', { name: 'Passend bij: Stationaire zuurstofconcentrator' })).toBeVisible();

  // Niets gekozen → melding
  await page.getByRole('button', { name: 'Verder naar controleren' }).click();
  await expect(page.getByText('Kies eerst minimaal één accessoire')).toBeVisible();

  const plus = page.getByRole('button', { name: 'Eén Neusbril meer' });
  await plus.click();
  await plus.click();
  await expect(page.getByRole('status', { name: 'Aantal Neusbril' })).toHaveText('2');
  await page.getByRole('button', { name: 'Verder naar controleren' }).click();

  const review = page.getByRole('region', { name: 'Controleer uw aanvraag' });
  await expect(review).toContainText('2 × Neusbril');
  await expect(review).toContainText('Lindelaan 14');

  await review.getByRole('button', { name: 'Aanvraag bevestigen' }).click();
  await expect(page.getByText('Bevestig eerst dat het afleveradres klopt.')).toBeVisible();
  await review.getByLabel('Dit afleveradres klopt').check();
  await review.getByRole('button', { name: 'Aanvraag bevestigen' }).click();

  const ok = page.getByRole('status').filter({ hasText: 'Uw aanvraag is ontvangen' });
  await expect(ok).toContainText(/Aanvraagnummer: AV-\d{4}-\d{4}/);
  await expect(ok).toContainText('Status: Aanvraag ontvangen');
  const number = (await ok.locator('.mono').textContent())!;

  await page.reload();
  const overview = page.getByRole('region', { name: 'Mijn aanvragen' });
  const req = overview.getByRole('article', { name: `Aanvraag ${number}` });
  await expect(req).toContainText('Aanvraag ontvangen');
  await expect(req).toContainText('2 × Neusbril');
});

test('4. vraag stellen via het contactformulier', async ({ page }) => {
  await page.getByRole('link', { name: /^Contact/ }).click();

  const call = page.getByRole('link', { name: /^Bel Westfalen Medical, 0800 123 45 67/ });
  await expect(call).toHaveAttribute('href', 'tel:+31800123456');
  await expect(page.getByText('die kunnen wachten')).toBeVisible();

  await page.getByRole('button', { name: 'Vraag versturen' }).click();
  await expect(page.getByText('Kies waar uw vraag over gaat.')).toBeVisible();
  await expect(page.getByText('Schrijf uw vraag op.')).toBeVisible();

  await page.getByRole('radio', { name: 'Onderhoud' }).check();
  await page.getByLabel('Uw vraag').fill('Kan het onderhoudsbezoek ook op een ochtend plaatsvinden?');
  await page.getByRole('button', { name: 'Vraag versturen' }).click();

  const ok = page.getByRole('status').filter({ hasText: 'wij hebben uw vraag ontvangen' });
  await expect(ok).toContainText('Onderwerp: Onderhoud');
  await expect(ok).toContainText(/VR-\d{4}-\d{4}/);

  await page.reload();
  const sent = page.getByRole('region', { name: 'Uw verstuurde vragen' });
  await expect(sent.getByRole('article')).toHaveCount(1);
  await expect(sent).toContainText('Kan het onderhoudsbezoek ook op een ochtend plaatsvinden?');
});

test('5. adreswijziging doorgeven', async ({ page }) => {
  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Profiel' })).toBeVisible();
  await expect(page.getByText('j.devries@voorbeeld.nl')).toBeVisible();

  await page.getByRole('button', { name: 'Wijzigen adres' }).click();
  const form = page.getByRole('form', { name: 'Adres wijzigen' });
  await form.getByLabel('Straat en huisnummer').fill('Brink 3');
  await form.getByLabel('Postcode').fill('12345');
  await form.getByLabel('Woonplaats').fill('Deventer');
  await form.getByRole('button', { name: 'Wijziging doorgeven' }).click();
  await expect(form.getByText('Vul een geldige postcode in')).toBeVisible();

  await form.getByLabel('Postcode').fill('7411ke');
  await form.getByRole('button', { name: 'Wijziging doorgeven' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Uw wijziging is doorgegeven' })).toBeVisible();

  // Huidig geregistreerd adres blijft zichtbaar zolang de wijziging loopt
  const data = page.getByRole('region', { name: 'Mijn gegevens' });
  await expect(data).toContainText('Adres (huidig geregistreerd)');
  await expect(data).toContainText('Lindelaan 14');
  await expect(data).toContainText('Wijziging in behandeling');
  await expect(data).toContainText('Brink 3, 7411 KE Deventer');

  await page.reload();
  const change = page.getByRole('article', { name: 'Wijziging Adres' });
  await expect(change).toContainText('In behandeling');
  await expect(page.getByRole('region', { name: 'Mijn gegevens' })).toContainText('Lindelaan 14');

  // Demo: backoffice verwerkt de wijziging
  await page.getByText('Demo-instellingen').click();
  await page.getByRole('button', { name: /Verwerk openstaande wijzigingen/ }).click();
  await expect(change).toContainText('Verwerkt');
  await expect(page.getByRole('region', { name: 'Mijn gegevens' })).toContainText('Brink 3');
});

test('lege schermen en storingsmeldingen', async ({ page }) => {
  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  await page.getByText('Demo-instellingen').click();
  await page.getByRole('button', { name: 'Toon lege situatie' }).click();

  await nav(page).getByRole('link', { name: 'Start' }).click();
  await expect(page.getByText('Er is nog geen monteursbezoek gepland')).toBeVisible();
  await nav(page).getByRole('link', { name: 'Apparatuur' }).click();
  await expect(page.getByText('Er zijn geen apparaten aan u gekoppeld')).toBeVisible();

  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  await page.getByText('Demo-instellingen').click();
  await page.getByLabel('Simuleer een verbindingsstoring').check();
  await nav(page).getByRole('link', { name: 'Afspraken' }).click();
  await expect(page.getByRole('alert')).toContainText('Het lukt nu niet om uw gegevens te tonen');
  await expect(page.getByRole('button', { name: 'Opnieuw proberen' })).toBeVisible();
});

test('profiel: IBAN wijzigen met controle, BSN alleen de laatste 4 cijfers', async ({ page }) => {
  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  const data = page.getByRole('region', { name: 'Mijn gegevens' });
  await expect(data).toContainText('NL13 TEST 0123 4567 89');
  await expect(data).toContainText('*****9872');
  await expect(data).toContainText('Uw BSN kunt u niet wijzigen');
  await expect(data.getByRole('button', { name: /Wijzigen bsn/i })).toHaveCount(0);

  await data.getByRole('button', { name: 'Wijzigen iban' }).click();
  const form = page.getByRole('form', { name: 'IBAN wijzigen' });
  await form.getByLabel('Nieuw IBAN').fill('NL13 TEST 0123 4567 88');
  await form.getByRole('button', { name: 'Wijziging doorgeven' }).click();
  await expect(form.getByText('Dit IBAN klopt niet')).toBeVisible();
  await form.getByLabel('Nieuw IBAN').fill('nl91abna0417164300');
  await form.getByRole('button', { name: 'Wijziging doorgeven' }).click();
  await expect(page.getByText('Uw wijziging is doorgegeven')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Wijziging IBAN' })).toContainText('NL91 ABNA 0417 1643 00');
});
