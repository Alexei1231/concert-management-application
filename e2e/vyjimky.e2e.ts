/** TS-02 až TS-06 – výjimky, průchod v prohlížeči nad demo daty (koncert The Pepperonis 18. 3. 2027). */
import { expect, test, type Page } from '@playwright/test';
import { detail, jdi, kc, otevritOdkazZEmailu, prejit, role, snimek, start } from './pomocnik';

async function obsazeno(page: Page): Promise<number> {
  const t = await page.getByText(/Obsazeno \d+ z 60 míst/).textContent();
  return Number(t!.match(/Obsazeno (\d+)/)![1]);
}

/** T-7 bez odpovědi: 11. 3. 09:00 žádost, 12. 3. 09:00 lhůta. */
async function vypadekT7(page: Page): Promise<string> {
  await start(page);
  const id = await detail(page, 'The Pepperonis');
  await prejit(page, '2027-03-11T09:00');
  await jdi(page, '/zpravy');
  await expect(page.locator('article.zprava', { hasText: 'Potvrzení účasti na koncertu 18. 3. 2027 (T-7)' })).toContainText('pepperonis@kapela.example');
  await prejit(page, '2027-03-12T09:00');
  await jdi(page, `/koncerty/${id}`);
  await expect(page.locator('tr', { hasText: 'T-7 (potvrzení účasti)' })).toContainText('Bez odpovědi');
  await expect(page.getByText('Vyžaduje akci: Zajistit náhradní kapelu').first()).toBeVisible();
  return id;
}

test('TS-02: kapela nepotvrdí účast v T-7, náhrada se nenajde → zrušení', async ({ page }) => {
  const id = await vypadekT7(page);
  const pocetRezervaci = Number((await page.getByText(/^Rezervace \(\d+\)$/).textContent())!.match(/\d+/)![0]);
  await jdi(page, '/upozorneni');
  await expect(page.locator('article.zprava', { hasText: 'Kapela nepotvrdila účast (T-7)' })).toBeVisible();

  await jdi(page, `/koncerty/${id}`);
  await expect(page.getByRole('heading', { name: 'Zajistit náhradní kapelu' })).toBeVisible();
  await expect(page.getByText(/Storno podle dohody:/)).toContainText(kc('2 000'));
  const zrusit = page.getByRole('button', { name: 'Zrušit koncert' });
  await expect(zrusit).toBeDisabled(); // bez důvodu
  await page.locator('#duvod').fill('Kapela nepotvrdila účast a náhradu se nepodařilo zajistit.');
  await zrusit.click();
  await expect(page.locator('h1 .stitek')).toHaveText('Zrušeno');
  await snimek(page, 'ts02-zruseno');

  await jdi(page, '/zpravy');
  await page.locator('#typ-zpravy').selectOption('ZRUSENI');
  await expect(page.locator('article.zprava')).toHaveCount(pocetRezervaci);
  await page.locator('#typ-zpravy').selectOption('STORNO');
  await expect(page.locator('article.zprava').first()).toContainText(kc('2 000'));
  await expect(page.locator('article.zprava').first()).toContainText('pepperonis@kapela.example');

  await jdi(page, `/koncerty/${id}`);
  await page.getByText(/^Rezervace \(\d+\)$/).click();
  await expect(page.locator('td', { hasText: 'Potvrzená' })).toHaveCount(0);
  await expect(page.locator('td', { hasText: 'Zrušená koncertem' })).toHaveCount(pocetRezervaci);

  await jdi(page, `/koncert/${id}`);
  await expect(page.getByText('Koncert je zrušen.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rezervovat' })).toBeDisabled();
});

test('TS-03: náhradní kapela zajištěna', async ({ page }) => {
  const id = await vypadekT7(page);
  const pred = await obsazeno(page);
  await page.locator('li', { hasText: 'Mozzarella Jazz Trio' }).getByRole('button', { name: 'Převést na tuto kapelu' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Ke schválení');
  await expect(page.getByRole('heading', { name: 'Připravit dohodu podle šablony' })).toBeVisible();
  await expect(page.locator('#doh-honorar')).toHaveValue('80'); // předvyplněno z původní dohody
  await page.getByRole('button', { name: 'Předat ke schválení' }).click();

  await role(page, 'MAJITEL');
  await jdi(page, '/ke-schvaleni');
  await expect(page.getByText(/verze 2/)).toBeVisible();
  await page.getByRole('link', { name: /Mozzarella Jazz Trio/ }).click();
  await page.getByRole('button', { name: 'Schválit' }).click();

  await otevritOdkazZEmailu(page, 'Dohoda k podpisu – koncert 18. 3. 2027');
  await expect(page.getByText('Mozzarella Jazz Trio').first()).toBeVisible();
  await page.getByRole('button', { name: 'Potvrdit dohodu' }).click();
  await expect(page.getByText('Dohoda je potvrzena')).toBeVisible();

  await jdi(page, `/koncerty/${id}`);
  await expect(page.locator('h1')).toContainText('Mozzarella Jazz Trio');
  await expect(page.locator('h1 .stitek')).toHaveText('Sjednáno');
  await expect(page.locator('tr', { hasText: 'T-7 (potvrzení účasti)' })).toContainText('Vyřešeno náhradou');
  expect(await obsazeno(page)).toBe(pred);
  await snimek(page, 'ts03-nahrada-sjednano');

  // T-1 se pošle náhradní kapele
  await prejit(page, '2027-03-17T09:00');
  await jdi(page, '/zpravy');
  await expect(page.locator('article.zprava', { hasText: 'Ověření příjezdu na koncert 18. 3. 2027 (T-1)' })).toContainText(
    'mozzarella.trio@kapela.example',
  );
});

test('TS-04: plná kapacita a uzávěrka', async ({ page }) => {
  await start(page);
  const id = await detail(page, 'The Pepperonis');
  let volno = 60 - (await obsazeno(page));
  await role(page, 'OBSLUHA');
  await jdi(page, '/telefonicka-rezervace');
  let i = 0;
  async function rezervovat(osob: number) {
    i++;
    await page.getByLabel('Jméno a příjmení').fill(`Host Kapacita ${i}`);
    await page.getByLabel('Telefon').fill('777000111');
    await page.getByLabel('E-mail').fill(`kapacita${i}@example.com`);
    await page.getByLabel('Počet osob (1–8)').fill(String(osob));
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Rezervovat' }).click();
  }
  while (volno > 3) {
    const n = Math.min(8, volno - 3);
    await rezervovat(n);
    await expect(page.getByText('Rezervace uložena')).toBeVisible();
    volno -= n;
  }
  await expect(page.getByText('Zbývají 3 místa')).toBeVisible(); // obsazeno 57
  await rezervovat(4);
  await expect(page.getByRole('alert')).toContainText('Zbývají 3 místa');
  await snimek(page, 'ts04-kapacita');
  await page.getByLabel('Počet osob (1–8)').fill('3');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Rezervovat' }).click();
  await expect(page.getByText('Koncert je vyprodaný')).toBeVisible();

  await prejit(page, '2027-03-16T00:00');
  await jdi(page, `/koncert/${id}`);
  await expect(page.getByText('Rezervace jsou uzavřeny')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rezervovat' })).toBeDisabled();
  // host už nemůže zrušit rezervaci
  await otevritOdkazZEmailu(page, /Potvrzení rezervace .* 18\. 3\. 2027/);
  await page.getByRole('button', { name: 'Zrušit rezervaci' }).click();
  await expect(page.getByText(/Rezervace jsou uzavřeny – rezervaci už nelze zrušit online/)).toBeVisible();
});

test('TS-05: majitel vrátí dohodu a vyúčtování', async ({ page }) => {
  await start(page);
  // dohoda: Sýrová Pětka až po předání ke schválení
  const id = await detail(page, 'Sýrová Pětka');
  for (const k of ['zanr', 'reference', 'honorar']) await page.locator(`input[name="krit-${k}"]`).first().check();
  await page.getByRole('button', { name: 'Uložit výsledek prověření' }).click();
  await page.locator('#termin-0').fill('2027-04-23');
  await page.getByRole('button', { name: 'Nabídnout volné termíny' }).click();
  await otevritOdkazZEmailu(page, 'Volné termíny pro koncert v pizzerii');
  await page.getByLabel('23. 4. 2027').check();
  await page.getByRole('button', { name: 'Vybrat termín' }).click();
  await jdi(page, `/koncerty/${id}`);
  await page.locator('#doh-cas_prijezdu').fill('17:00');
  await page.locator('#doh-cas_zacatku').fill('19:30');
  await page.locator('#doh-honorar').fill('70');
  await page.locator('#doh-storno').fill('Storno při výpadku kapely.');
  await page.locator('#doh-storno-castka').fill('1500');
  await page.getByRole('button', { name: 'Předat ke schválení' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Ke schválení');

  await role(page, 'MAJITEL');
  const vratit = page.getByRole('button', { name: 'Vrátit k úpravě' });
  await expect(vratit).toBeDisabled(); // AC-04
  await page.locator('#doh-komentar').fill('Storno 1 500 Kč je málo, navrhněte 2 500 Kč.');
  await vratit.click();
  await role(page, 'KOORDINATOR');
  await expect(page.locator('h1 .stitek')).toHaveText('Prověřeno');
  await expect(page.getByText('Majitel dohodu vrátil s komentářem: „Storno 1 500 Kč je málo, navrhněte 2 500 Kč.“')).toBeVisible();
  await snimek(page, 'ts05-dohoda-vracena');
  await jdi(page, '/upozorneni');
  await expect(page.locator('article.zprava', { hasText: 'Dohoda vrácena k úpravě' })).toBeVisible();

  // vyúčtování: Mozzarella Jazz Trio (ukončeno 7. 3.), ukázkový CSV
  const idM = await detail(page, 'Mozzarella Jazz Trio');
  await page.getByLabel('Soubor CSV z pokladního systému').setInputFiles('public/ukazkovy_import_pokladna.csv');
  await expect(page.locator('#vyu-vstupne')).toHaveValue('4500');
  await expect(page.locator('#vyu-trzba')).toHaveValue('12500');
  await expect(page.getByText(/Honorář podle dohody/)).toContainText(kc('3 600'));
  // druhý import vyžaduje potvrzení (dialog se potvrdí)
  await page.getByLabel('Soubor CSV z pokladního systému').setInputFiles('public/ukazkovy_import_pokladna.csv');
  await expect(page.getByText('Data z pokladního systému naimportována.')).toBeVisible();
  await page.locator('#vyu-doklad').fill('VYP-2027-012');
  await page.getByRole('button', { name: 'Zaevidovat výplatu' }).click();
  await page.getByRole('button', { name: 'Předat ke kontrole' }).click();
  await role(page, 'MAJITEL');
  const vratitV = page.getByRole('button', { name: 'Vrátit s komentářem' });
  await expect(vratitV).toBeDisabled();
  await page.locator('#vyu-komentar').fill('Chybí náklady na suroviny.');
  await vratitV.click();
  await role(page, 'KOORDINATOR');
  await jdi(page, `/koncerty/${idM}`);
  await expect(page.getByText('Majitel vrátil vyúčtování: „Chybí náklady na suroviny.“')).toBeVisible();
  await page.locator('#vyu-naklady_suroviny').fill('3900');
  await page.getByRole('button', { name: 'Uložit vyúčtování' }).click();
  await page.getByRole('button', { name: 'Předat ke kontrole' }).click();
  await role(page, 'MAJITEL');
  await page.getByRole('button', { name: 'Schválit' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Vyúčtováno');
});

test('TS-06: kapela nepotvrdí příjezd v T-1', async ({ page }) => {
  await start(page);
  const id = await detail(page, 'The Pepperonis');
  await prejit(page, '2027-03-11T10:00');
  await otevritOdkazZEmailu(page, 'Potvrzení účasti na koncertu 18. 3. 2027 (T-7)');
  await page.getByRole('button', { name: 'Potvrdit účast' }).click();
  await prejit(page, '2027-03-17T12:00');
  await jdi(page, `/koncerty/${id}`);
  await expect(page.locator('tr', { hasText: 'T-1 (ověření příjezdu)' })).toContainText('Bez odpovědi');
  await expect(page.getByText('Náhradní kapelu už nelze zajistit')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Převést na tuto kapelu' })).toHaveCount(0);
  await expect(page.getByText(/Storno podle dohody:/)).toContainText(kc('2 000'));
  await snimek(page, 'ts06-t1-bez-odpovedi');
  // odkaz T-1 po lhůtě
  await otevritOdkazZEmailu(page, 'Ověření příjezdu na koncert 18. 3. 2027 (T-1)');
  await expect(page.getByText('Lhůta pro potvrzení vypršela, kontaktujte koordinátora')).toBeVisible();
});

test('Další kontroly: AC-19, AC-20, Zpožděné, NFR-01 (360 px)', async ({ page }) => {
  await start(page);
  const id = await detail(page, 'The Pepperonis');
  await role(page, 'KUCHYNE');
  await jdi(page, `/dohoda/${id}`);
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();

  // FR-12 Zpožděné: Mozzarella skončila 7. 3. 22:00, lhůta 8. 3. 22:00
  await prejit(page, '2027-03-08T22:01');
  await role(page, 'KOORDINATOR');
  await jdi(page, '/koncerty');
  await expect(page.locator('tr', { hasText: 'Mozzarella Jazz Trio' })).toContainText('Zpožděné');

  // AC-20: 31 dní po 7. 3. → 7. 4., běh v 03:00
  const idM = await detail(page, 'Mozzarella Jazz Trio');
  await prejit(page, '2027-04-07T03:00');
  await jdi(page, `/koncerty/${idM}`);
  await page.getByText(/^Rezervace \(\d+\)$/).click();
  await expect(page.locator('td', { hasText: 'anonymizováno' }).first()).toBeVisible();
  await expect(page.locator('td', { hasText: 'Jana Dvořáková' })).toHaveCount(0);

  // NFR-01: šířka 360 px bez vodorovného posunu stránky
  await page.setViewportSize({ width: 360, height: 800 });
  const sirky: Record<string, string> = {};
  for (const [r, cesta] of [
    ['KOORDINATOR', '/koncerty'],
    ['KOORDINATOR', `/koncerty/${id}`],
    ['OBSLUHA', '/telefonicka-rezervace'],
    ['KUCHYNE', '/seznamy-hostu'],
    ['KOORDINATOR', `/koncert/${id}`],
  ] as const) {
    await role(page, r);
    await jdi(page, cesta);
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.waitForTimeout(200);
    // šířka dokumentu + prvky, které přesahují obrazovku mimo posuvné tabulky
    sirky[cesta] = await page.evaluate(() => {
      const w = document.documentElement.scrollWidth;
      if (w <= 360) return 'ok';
      const viníci = [...document.querySelectorAll('body *')]
        .filter((e) => e.getBoundingClientRect().right > 360.5 && !e.parentElement?.closest('.tabulka'))
        .slice(0, 5)
        .map((e) => `${e.tagName}.${(e as HTMLElement).className}: ${(e.textContent ?? '').slice(0, 40)}`);
      return `${w}px – ${viníci.join(' | ')}`;
    });
  }
  await jdi(page, `/koncert/${id}`);
  await snimek(page, 'nfr01-360px-verejna-stranka');
  for (const [cesta, w] of Object.entries(sirky)) expect(w, `šířka ${cesta}`).toBe('ok');
});
