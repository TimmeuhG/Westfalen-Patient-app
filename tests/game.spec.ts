import { expect, test } from '@playwright/test';

/** Paardenspel: derde weergave naast App en Portaal (grote schermen). */
test.use({ viewport: { width: 1280, height: 800 } });

test('Game-weergave: starten met spatie, botsen, opnieuw en terug naar de app', async ({ page }) => {
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Game' }).click();
  await expect(page.getByRole('heading', { name: 'Spring over de hekjes' })).toBeVisible();
  await expect(page.getByText('Klaar voor de start?')).toBeVisible();

  await page.keyboard.press('Space');
  await expect(page.getByText('Klaar voor de start?')).toBeHidden();
  // Niet springen: het paard loopt vanzelf tegen een hekje
  await expect(page.getByText('Au, het hekje!')).toBeVisible({ timeout: 10000 });
  await page.getByRole('button', { name: 'Nog een keer' }).click();
  await expect(page.getByText('Au, het hekje!')).toBeHidden();

  // Keuze blijft na vernieuwen
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Spring over de hekjes' })).toBeVisible();
  await page.getByRole('button', { name: 'App' }).click();
  await expect(page.locator('.app .tab-bar')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Spring over de hekjes' })).toBeHidden();
});

test('met springen gaat het paard over de hekjes en telt de score', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('westfalen-view-mode', 'game'));
  await page.goto('/#/');
  await expect(page.getByText('Klaar voor de start?')).toBeVisible();
  await page.keyboard.press('Space');
  // Eenvoudige "speler": springt als een hekje vlak voor het paard staat
  await page.evaluate(async () => {
    const get = (window as unknown as { __horseGame: () => any }).__horseGame;
    const end = performance.now() + 8000;
    while (performance.now() < end) {
      const s = get();
      if (s.phase !== 'playing') break;
      const next = s.fences.find((f: any) => f.x + f.w > s.horseX);
      const lead = s.speed * 0.3;
      if (next && s.y === 0 && next.x - (s.horseX + s.horseW * 0.82) < lead) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
      }
      await new Promise((r) => setTimeout(r, 16));
    }
  });
  expect(Number(await page.getByTestId('game-score').innerText())).toBeGreaterThanOrEqual(3);
});

test('zuurstof raakt op: waarschuwing en daarna game over', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('westfalen-view-mode', 'game'));
  await page.goto('/#/');
  await expect(page.getByText(/vang de blauwe O₂-bubbels/)).toBeVisible();
  await page.keyboard.press('Space');
  await page.evaluate(() => (window as unknown as { __horseSetO2: (v: number) => void }).__horseSetO2(15));
  await expect(page.getByText('Zuurstof bijna op! Vang een O₂-bubbel')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __horseSetO2: (v: number) => void }).__horseSetO2(0.5));
  await expect(page.getByText('Oei, de zuurstof is op!')).toBeVisible();
  await expect(page.getByTestId('game-o2')).toHaveText('0%');
});
