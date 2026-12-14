import { expect, test, type Page } from '@playwright/test';

/**
 * Tellerstand voor de stroomkostenvergoeding en monteursbezoeken, op mobiel formaat.
 */

const nav = (page: Page) => page.getByRole('navigation', { name: 'Hoofdmenu' });

async function openDemoPanel(page: Page) {
  await nav(page).getByRole('link', { name: 'Profiel' }).click();
  await page.getByText('Demo-instellingen').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Johanna');
});

test('startscherm toont de twee hoofdacties direct in beeld', async ({ page }) => {
  const actions = page.getByRole('navigation', { name: 'Snel naar' });
  await expect(actions.getByRole('link', { name: 'Tellerstand doorgeven' })).toBeInViewport();
  await expect(actions.getByRole('link', { name: 'Mijn monteursbezoek' })).toBeInViewport();
});

test('tellerstand doorgeven: kiezen, fouten, controle, samenvatting, bevestiging en historie', async ({ page }) => {
  await page
    .getByRole('navigation', { name: 'Snel naar' })
    .getByRole('link', { name: 'Tellerstand doorgeven' })
    .click();
  await expect(
    page.getByText('Geef de tellerstand van uw zuurstofapparaat door voor uw stroomkostenvergoeding.'),
  ).toBeVisible();

  // 1. Apparaat kiezen, met naam en serienummer
  await expect(
    page.getByRole('link', { name: /Mobiele zuurstofconcentrator.*Inogen Rove 6.*DEMO-POR-883072/ }),
  ).toBeVisible();
  await page.getByRole('link', { name: /Stationaire zuurstofconcentrator.*DEMO-CON-204518/ }).click();

  // 2. Laatst doorgegeven stand met datum
  const device = page.getByRole('region', { name: 'Gekozen apparaat' });
  await expect(device).toContainText(/Laatst doorgegeven: 12\.480 uur, afgelezen op \d+ \w+ \d{4}/);

  // 3. Invoer met eenheid en numeriek toetsenbord
  const input = page.getByLabel('Huidige tellerstand');
  await expect(input).toHaveAttribute('inputmode', 'decimal');
  await expect(page.locator('.input-suffix .suffix')).toHaveText('uur');
  const next = page.getByRole('button', { name: 'Verder' });

  // 4. Foutmeldingen
  await next.click();
  await expect(page.getByText('Vul de tellerstand in.')).toBeVisible();
  await input.fill('twaalf');
  await next.click();
  await expect(page.getByText('Gebruik alleen cijfers en eventueel een komma.')).toBeVisible();
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await input.fill('12480,555');
  await next.click();
  await expect(page.getByText('Gebruik maximaal twee cijfers na de komma.')).toBeVisible();

  // Lager dan vorige stand → controleren, met contactmogelijkheid
  await input.fill('1248');
  await next.click();
  const check = page.getByRole('alertdialog', { name: 'Controleer de tellerstand' });
  await expect(check).toContainText('lager dan de vorige stand van dit apparaat');
  await expect(check.getByRole('link', { name: /Bel Westfalen Medical/ })).toHaveAttribute('href', 'tel:+31800123456');
  await check.getByRole('button', { name: 'Stand aanpassen' }).click();

  // 5. Komma als decimaalteken → samenvatting
  await input.fill('12612,5');
  await next.click();
  const summary = page.getByRole('region', { name: 'Controleer en verstuur' });
  await expect(summary).toContainText('Stationaire zuurstofconcentrator');
  await expect(summary).toContainText('DEMO-CON-204518');
  await expect(summary).toContainText('12.612,5 uur');
  await expect(summary).toContainText('Afgelezen op');

  // Dubbel tikken: twee klikken in dezelfde tik, vóór React de knop kan uitschakelen
  await summary.getByRole('button', { name: 'Tellerstand versturen' }).evaluate((b: HTMLButtonElement) => {
    b.click();
    b.click();
  });
  const ok = page.getByRole('status').filter({ hasText: 'Uw tellerstand is ontvangen' });
  await expect(ok).toContainText('12.612,5 uur');
  await expect(ok).toContainText(/TS-\d{4}-\d{4}/);
  await expect(page.getByText('Wij bevestigen hiermee alleen dat wij uw tellerstand hebben ontvangen.')).toBeVisible();

  const history = page.getByRole('region', { name: 'Eerder doorgegeven standen' });
  await expect(history.getByRole('listitem')).toHaveCount(2);

  // Na vernieuwen: stand staat in de historie, één keer
  await page.reload();
  await expect(history.getByRole('listitem')).toHaveCount(2);
  await expect(history.getByRole('listitem').first()).toContainText('12.612,5 uur');
  await expect(device).toContainText('Laatst doorgegeven: 12.612,5 uur');
});

test('standen worden per apparaat vergeleken', async ({ page }) => {
  await page.goto('/#/apparatuur/dev-por-01/tellerstand');
  await expect(page.getByRole('region', { name: 'Gekozen apparaat' })).toContainText(
    'nog geen tellerstand doorgegeven',
  );
  // Lager dan de stand van het andere apparaat, maar dit apparaat heeft nog geen stand: geen controlevraag
  await page.getByLabel('Huidige tellerstand').fill('35');
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Controleer en verstuur' })).toContainText('35 uur');
});

test('één apparaat wordt automatisch gekozen', async ({ page }) => {
  await openDemoPanel(page);
  await page.getByRole('button', { name: 'Toon patiënt met één apparaat' }).click();
  await page.goto('/#/tellerstand');
  await expect(page.getByRole('region', { name: 'Gekozen apparaat' })).toContainText(
    'Stationaire zuurstofconcentrator',
  );
  await expect(page.getByLabel('Huidige tellerstand')).toBeVisible();
  await expect(page.getByText('Voor welk apparaat geeft u de stand door?')).toHaveCount(0);
});

test('monteursbezoek met tijdvak bekijken', async ({ page }) => {
  await page.getByRole('navigation', { name: 'Snel naar' }).getByRole('link', { name: 'Mijn monteursbezoek' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Onderhoud' })).toBeVisible();
  const planning = page.getByRole('region', { name: 'Wanneer komt de monteur?' });
  await expect(planning).toContainText('Geplande datum');
  await expect(planning).toContainText('Verwachte aankomsttijd');
  await expect(planning).toContainText('Tussen 10.00 en 12.00 uur');
  await expect(planning).toContainText('Lindelaan 14');
  await expect(planning).toContainText('Het tijdvak is een verwachting');
  await expect(page.getByRole('link', { name: /Bel Westfalen Medical/ })).toHaveAttribute('href', 'tel:+31800123456');
});

test('monteursbezoeken zonder tijdvak, zonder datum, gewijzigd en geannuleerd', async ({ page }) => {
  await nav(page).getByRole('link', { name: 'Afspraken' }).click();
  const visits = page.getByRole('region', { name: 'Monteursbezoeken' });

  // Alleen datum bekend + gewijzigd
  const moved = visits.getByRole('link', { name: /^Jaarcontrole, Gewijzigd/ });
  await expect(moved).toContainText('het tijdvak volgt');
  // Alleen verwachte periode
  await expect(
    visits.getByRole('link', { name: /^Onderhoud, Gepland: Verwacht in [a-z]+( \d{4})? · de datum volgt/ }),
  ).toBeVisible();
  // Geannuleerd en uitgevoerd
  await expect(visits.getByRole('link', { name: /^Jaarcontrole, Geannuleerd/ })).toBeVisible();
  await expect(visits.getByRole('link', { name: /^Eerste controle, Afgerond: Uitgevoerd op/ })).toBeVisible();

  await moved.click();
  await expect(page.getByText('Dit bezoek is verplaatst')).toBeVisible();
  const planning = page.getByRole('region', { name: 'Wanneer komt de monteur?' });
  await expect(planning.getByText('Het tijdvak volgt')).toBeVisible();

  await page.getByRole('button', { name: 'Terug' }).click();
  await visits.getByRole('link', { name: /^Jaarcontrole, Geannuleerd/ }).click();
  await expect(page.getByText('Dit bezoek is geannuleerd')).toBeVisible();
});

test('geen monteursbezoek gepland', async ({ page }) => {
  await openDemoPanel(page);
  await page.getByRole('button', { name: 'Toon lege situatie' }).click();
  await nav(page).getByRole('link', { name: 'Start' }).click();
  await expect(
    page
      .getByRole('region', { name: 'Eerstvolgend monteursbezoek' })
      .getByText('Er is nog geen monteursbezoek gepland'),
  ).toBeVisible();
});

test('apparatuur en accessoires tonen een afbeelding', async ({ page }) => {
  await page.goto('/#/apparatuur');
  for (const alt of ['DeVilbiss C525 zuurstofconcentrator', 'Inogen Rove 6 met accu']) {
    const img = page.getByRole('img', { name: alt });
    await expect(img).toBeVisible();
    // Webshopfoto's staan in de app zelf (geen hotlink), zodat ze altijd laden.
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0 && i.src.includes('img/webshop/'))).toBe(true);
  }
  await expect(page.getByText('Inogen Rove 6')).toBeVisible();
  await page.goto('/#/accessoires');
  const img = page.getByRole('img', { name: 'Intersurgical neusbril voor volwassenen' });
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0 && i.src.includes('img/webshop/'))).toBe(true);
});

test('tekstgrootte kan groter en blijft bewaard', async ({ page }) => {
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  const before = await size();
  await page.getByRole('button', { name: /^Tekstgrootte normaal/ }).click();
  await expect(page.getByRole('button', { name: /^Tekstgrootte groot/ })).toBeVisible();
  expect(await size()).toBeGreaterThan(before);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Tekstgrootte groot/ })).toBeVisible();
});

test('stappenbalk laat zien waar de patiënt is', async ({ page }) => {
  await page.goto('/#/apparatuur/dev-con-01/tellerstand');
  await expect(page.getByText('Stap 1 van 3: Invullen')).toBeVisible();
  await page.getByLabel('Huidige tellerstand').fill('12600');
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByText('Stap 2 van 3: Controleren')).toBeVisible();
  await page.getByRole('button', { name: 'Tellerstand versturen' }).click();
  await expect(page.getByText('Stap 3 van 3: Verstuurd')).toBeVisible();
});
