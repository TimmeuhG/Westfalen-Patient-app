import { expect, test } from '@playwright/test';

/** Tellerstand uit een foto lezen. De herkenner wordt hier vervangen, zodat de test voorspelbaar is. */

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC',
  'base64',
);
const photo = { name: 'teller.png', mimeType: 'image/png', buffer: PNG };

async function useRecognizer(page: import('@playwright/test').Page, result: { value: number | null; text: string; confidence: number }) {
  await page.addInitScript((r) => {
    (window as unknown as { __meterRecognizer: unknown }).__meterRecognizer = {
      recognize: () => new Promise((res) => setTimeout(() => res(r), 300)),
    };
  }, result);
}

test('foto wordt uitgelezen; patiënt bevestigt het voorstel', async ({ page }) => {
  await useRecognizer(page, { value: 12600.5, text: '12600,5', confidence: 92 });
  await page.goto('/#/apparatuur/dev-con-01/tellerstand');
  await page.locator('#meterPhoto').setInputFiles(photo);
  await expect(page.getByText('De app leest de stand uit de foto…')).toBeVisible();
  await expect(page.getByText('Op de foto lezen wij:')).toBeVisible();
  await expect(page.getByText('12.600,5 uur').first()).toBeVisible();
  // Niets wordt automatisch ingevuld zonder bevestiging
  await expect(page.getByLabel('Huidige tellerstand')).toHaveValue('');
  await page.getByRole('button', { name: 'Ja, dit getal invullen' }).click();
  await expect(page.getByLabel('Huidige tellerstand')).toHaveValue('12600,5');
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByRole('region', { name: 'Controleer en verstuur' })).toContainText('12.600,5 uur');
});

test('lage zekerheid en afwijkende invoer geven een waarschuwing', async ({ page }) => {
  await useRecognizer(page, { value: 12650, text: '12650', confidence: 41 });
  await page.goto('/#/apparatuur/dev-con-01/tellerstand');
  await page.locator('#meterPhoto').setInputFiles(photo);
  await expect(page.getByText('Wij weten het niet zeker')).toBeVisible();
  await page.getByRole('button', { name: 'Nee, ik vul zelf in' }).click();
  await page.getByLabel('Huidige tellerstand').fill('12600');
  await page.getByRole('button', { name: 'Verder' }).click();
  await expect(page.getByText(/op de foto lazen wij 12\.650 uur/)).toBeVisible();
});

test('geen getal gevonden: patiënt vult zelf in', async ({ page }) => {
  await useRecognizer(page, { value: null, text: '', confidence: 0 });
  await page.goto('/#/apparatuur/dev-con-01/tellerstand');
  await page.locator('#meterPhoto').setInputFiles(photo);
  await expect(page.getByText(/Wij konden de stand niet lezen/)).toBeVisible();
});

/**
 * Echte tellerfoto's via de serverfunctie (Claude). De serverfunctie wordt hier nagebootst:
 * de test controleert dat de app de echte foto verkleind als JPEG verstuurt en het antwoord toont.
 * De afleeskwaliteit zelf wordt getest met server/meter-ocr (npm run eval).
 */
for (const [file, answer, shown] of [
  ['urenteller-02891.png', { value: 2891, text: '02891|2', confidence: 94 }, '2.891 uur'],
  ['lcd-devilbiss-111-4.png', { value: 111.4, text: '111.4', confidence: 88 }, '111,4 uur'],
] as const) {
  test(`echte foto ${file} gaat naar de serverfunctie`, async ({ page }) => {
    const sent: string[] = [];
    await page.addInitScript(() => {
      (window as unknown as { __meterVisionUrl: string }).__meterVisionUrl = 'https://ocr.test/';
    });
    await page.route('https://ocr.test/', async (route) => {
      sent.push((route.request().postDataJSON() as { image: string }).image);
      await route.fulfill({ json: answer, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await page.goto('/#/apparatuur/dev-con-01/tellerstand');
    await page.locator('#meterPhoto').setInputFiles(`tests/fixtures/${file}`);
    await expect(page.getByText('Op de foto lezen wij:')).toBeVisible();
    await expect(page.getByText(shown).first()).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatch(/^data:image\/jpeg;base64,/);
  });
}
