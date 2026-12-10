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
  // Startscherm: eerstvolgende afspraak bovenaan
  const next = page.getByRole('article', { name: 'Zuurstoflevering' });
  await expect(next).toBeVisible();
  await expect(next).toContainText('Tussen 08:00 en 12:00 uur');
  await expect(next).toContainText('Gepland');

  // Vaste navigatie onderaan met vier items
  for (const label of ['Start', 'Afspraken', 'Mijn apparatuur', 'Profiel'])
    await expect(nav(page).getByRole('link', { name: label })).toBeVisible();

  await nav(page).getByRole('link', { name: 'Afspraken' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Afspraken' })).toBeVisible();

  const visit = page.getByRole('article', { name: 'Onderhoudsbezoek' });
  await expect(visit).toContainText('Het tijdvak is nog niet bekend');

  const past = page.getByRole('region', { name: 'Afgerond' }).getByRole('article').first();
  await expect(past).toContainText('Afgerond');
  await expect(past).toContainText('Plaatsgevonden');
  await expect(past).toContainText('om 14:37 uur');
});

test('2. tellerstand versturen, met foutmelding en controle bij lagere stand', async ({ page }) => {
  await page.getByRole('link', { name: /Tellerstand doorgeven/ }).click();
  // Twee apparaten: eerst kiezen
  await page.getByRole('link', { name: /Zuurstofconcentrator \(thuis\)/ }).click();
  await expect(page.getByText('Vorige stand:')).toContainText('12.480 uur');

  const input = page.getByLabel('Nieuwe tellerstand (in uren)');
  const send = page.getByRole('button', { name: 'Tellerstand versturen' });

  await send.click();
  await expect(page.getByText('Vul de tellerstand in.')).toBeVisible();

  await input.fill('12a50');
  await send.click();
  await expect(page.getByText('Gebruik alleen cijfers.')).toBeVisible();
  await expect(input).toHaveAttribute('aria-invalid', 'true');

  // Lager dan vorige stand → controlevraag
  await input.fill('1250');
  await send.click();
  const warning = page.getByRole('alertdialog', { name: 'Controleer de tellerstand' });
  await expect(warning).toContainText('lager dan de vorige stand');
  await warning.getByRole('button', { name: 'Stand aanpassen' }).click();

  await input.fill('12.612');
  await send.click();
  const ok = page.getByRole('status').filter({ hasText: 'wij hebben uw tellerstand ontvangen' });
  await expect(ok).toContainText('12.612 uur');
  await expect(ok).toContainText(/Ontvangstnummer: TS-\d{4}-\d{4}/);

  // Na vernieuwen nog zichtbaar
  await page.reload();
  const history = page.getByRole('region', { name: 'Eerder doorgegeven standen' });
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByRole('listitem').first()).toContainText('12.612 uur');
});

test('3. accessoire aanvragen', async ({ page }) => {
  await page.getByRole('link', { name: /Accessoires bestellen/ }).click();
  await expect(page.getByRole('heading', { name: 'Passend bij: Zuurstofconcentrator (thuis)' })).toBeVisible();

  // Niets gekozen → melding
  await page.getByRole('button', { name: 'Verder naar controleren' }).click();
  await expect(page.getByText('Kies eerst minimaal één accessoire')).toBeVisible();

  const plus = page.getByRole('button', { name: 'Eén Neusbril (zuurstofbril) meer' });
  await plus.click();
  await plus.click();
  await expect(page.getByRole('status', { name: 'Aantal Neusbril (zuurstofbril)' })).toHaveText('2');
  await page.getByRole('button', { name: 'Verder naar controleren' }).click();

  const review = page.getByRole('region', { name: 'Controleer uw aanvraag' });
  await expect(review).toContainText('2 × Neusbril (zuurstofbril)');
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
  await expect(req).toContainText('2 × Neusbril (zuurstofbril)');
});

test('4. vraag stellen via het contactformulier', async ({ page }) => {
  await page.getByRole('link', { name: /^Contact/ }).click();

  const call = page.getByRole('link', { name: /^Bel 0800 123 45 67/ });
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
  await expect(page.getByText('Er staan geen leveringen of bezoeken gepland')).toBeVisible();
  await nav(page).getByRole('link', { name: 'Mijn apparatuur' }).click();
  await expect(page.getByText('Er zijn geen apparaten aan u gekoppeld')).toBeVisible();

  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  await page.getByText('Demo-instellingen').click();
  await page.getByLabel('Simuleer een verbindingsstoring').check();
  await nav(page).getByRole('link', { name: 'Afspraken' }).click();
  await expect(page.getByRole('alert')).toContainText('Het lukt nu niet om uw gegevens te tonen');
  await expect(page.getByRole('button', { name: 'Opnieuw proberen' })).toBeVisible();
});
