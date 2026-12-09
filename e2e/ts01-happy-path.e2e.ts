/** TS-01 Happy path (od poptávky po vyúčtování) – průchod v prohlížeči. */
import { expect, test } from '@playwright/test';
import { jdi, kc, otevritOdkazZEmailu, prejit, role, snimek, start } from './pomocnik';

test('TS-01: happy path od poptávky po vyúčtování', async ({ page }) => {
  await start(page);

  // 1. FR-01 – poptávka
  await role(page, 'KOORDINATOR');
  await jdi(page, '/poptavka');
  await page.locator('#pop-nazev').fill('Těsto Band');
  await page.locator('#pop-email').fill('testo.band@kapela.example');
  await page.locator('#pop-zanr').fill('pop');
  await page.getByRole('button', { name: 'Zaevidovat poptávku' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Poptávka');
  const id = page.url().split('/').pop()!;

  // 2. FR-02 – prověření, vše Ano → Vyhovuje
  await expect(page.getByRole('button', { name: 'Uložit výsledek prověření' })).toBeDisabled();
  for (const k of ['zanr', 'reference', 'honorar']) await page.locator(`input[name="krit-${k}"]`).first().check();
  await expect(page.locator('input[name="vysledek"]').first()).toBeChecked(); // předvyplněno Vyhovuje
  await page.getByRole('button', { name: 'Uložit výsledek prověření' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Prověřeno');

  // 3. FR-03 – nabídka 3 termínů
  await page.locator('#termin-0').fill('2027-04-02');
  await page.locator('#termin-1').fill('2027-04-09');
  await page.locator('#termin-2').fill('2027-04-16');
  await page.getByRole('button', { name: 'Nabídnout volné termíny' }).click();
  await expect(page.getByText('Čeká se, až kapela vybere termín')).toBeVisible();

  // 4. AC-02 – kapela vybere termín přes odkaz z e-mailu
  await otevritOdkazZEmailu(page, 'Volné termíny pro koncert v pizzerii');
  await expect(page.getByRole('heading', { name: 'Výběr termínu koncertu' })).toBeVisible();
  await page.getByLabel('9. 4. 2027').check();
  await page.getByRole('button', { name: 'Vybrat termín' }).click();
  await expect(page.getByText('Termín 9. 4. 2027 je vybrán a zablokován')).toBeVisible();
  await jdi(page, '/kalendar');
  await expect(page.locator('tr', { hasText: '9. 4. 2027' })).toContainText('Těsto Band');

  // 5. FR-04, AC-03 – dohoda; bez storno podmínek nelze předat
  await jdi(page, `/koncerty/${id}`);
  await page.locator('#doh-cas_prijezdu').fill('17:00');
  await page.locator('#doh-cas_zacatku').fill('19:00');
  await page.locator('#doh-honorar').fill('80');
  await page.locator('#doh-storno-castka').fill('2000');
  await page.getByRole('button', { name: 'Předat ke schválení' }).click();
  await expect(page.getByRole('alert')).toContainText('Vyplňte storno podmínky.');
  await expect(page.locator('.chybne #doh-storno')).toBeVisible();
  await page.locator('#doh-storno').fill('Při nepotvrzení milníku a zrušení koncertu platí kapela storno.');
  await page.getByRole('button', { name: 'Předat ke schválení' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Ke schválení');

  // 6. FR-05 – majitel schválí
  await role(page, 'MAJITEL');
  await jdi(page, '/ke-schvaleni');
  await page.getByRole('link', { name: /Těsto Band/ }).click();
  await expect(page.getByRole('button', { name: 'Vrátit k úpravě' })).toBeDisabled();
  await page.getByRole('button', { name: 'Schválit' }).click();
  await expect(page.getByText('Dohoda je odeslaná kapele k podpisu')).toBeVisible();

  // 7. FR-06, AC-05 – kapela potvrdí; druhé otevření odkazu
  await otevritOdkazZEmailu(page, 'Dohoda k podpisu – koncert 9. 4. 2027');
  await page.getByRole('button', { name: 'Potvrdit dohodu' }).click();
  await expect(page.getByText('Dohoda je potvrzena')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Odkaz již byl použit')).toBeVisible();
  await snimek(page, 'ts01-07-odkaz-pouzit');
  await jdi(page, `/koncerty/${id}`);
  await expect(page.locator('h1 .stitek')).toHaveText('Sjednáno');

  // 8. FR-09, AC-12 – online rezervace hosta + telefonická rezervace obsluhy
  await jdi(page, `/koncert/${id}`);
  await page.getByRole('button', { name: 'Rezervovat' }).click();
  await page.getByLabel('Jméno a příjmení').fill('Jana Testová');
  await page.getByLabel('Telefon').fill('777123456');
  await page.getByLabel('E-mail').fill('jana.testova@example.com');
  await page.getByLabel('Počet osob (1–8)').fill('2');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Rezervovat' }).click();
  const potvrzeni = page.getByText(/Kód rezervace: [A-HJ-NP-Z2-9]{6}/);
  await expect(potvrzeni).toBeVisible();
  const kod = (await potvrzeni.textContent())!.match(/Kód rezervace: ([A-Z2-9]{6})/)![1];
  await snimek(page, 'ts01-08-rezervace-potvrzena');
  await role(page, 'KOORDINATOR');
  await jdi(page, '/zpravy');
  const email = page.locator('article.zprava', { hasText: `Potvrzení rezervace ${kod}` });
  await expect(email).toContainText('jana.testova@example.com');
  await expect(email.getByRole('link', { name: /zrušení rezervace/ })).toBeVisible();

  await role(page, 'OBSLUHA');
  await jdi(page, '/telefonicka-rezervace');
  await page.locator('#tel-koncert').selectOption({ label: '9. 4. 2027 – Těsto Band' });
  await page.getByLabel('Jméno a příjmení').fill('Karel Telefonický');
  await page.getByLabel('Telefon').fill('603111222');
  await page.getByLabel('E-mail').fill('karel@example.com');
  await page.getByLabel('Počet osob (1–8)').fill('3');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Rezervovat' }).click();
  await expect(page.getByText('Rezervace uložena')).toBeVisible();

  // 9. FR-07 – T-7 (2. 4. 09:00), kapela potvrdí účast
  await prejit(page, '2027-04-02T09:00');
  await otevritOdkazZEmailu(page, 'Potvrzení účasti na koncertu 9. 4. 2027 (T-7)');
  await page.getByRole('button', { name: 'Potvrdit účast' }).click();
  await expect(page.getByText('Účast potvrzena. Děkujeme.')).toBeVisible();

  // 10. FR-10, AC-13, AC-14 – uzávěrka 7. 4. 00:00
  await prejit(page, '2027-04-07T00:00');
  await jdi(page, `/koncert/${id}`);
  await expect(page.getByText('Rezervace jsou uzavřeny')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rezervovat' })).toBeDisabled();
  await role(page, 'KOORDINATOR');
  await jdi(page, '/zpravy');
  await expect(page.locator('article.zprava', { hasText: 'Počet hostů na koncert 9. 4. 2027: 5 osob' })).toContainText('kuchyne@pizzerie.example');
  await role(page, 'KUCHYNE');
  await jdi(page, '/seznamy-hostu');
  await expect(page.locator('tr', { hasText: 'Těsto Band' })).toContainText('5');
  await snimek(page, 'ts01-10-kuchyne-seznamy-hostu');

  // 11. T-1 (8. 4. 09:00), kapela potvrdí příjezd
  await prejit(page, '2027-04-08T09:00');
  await otevritOdkazZEmailu(page, 'Ověření příjezdu na koncert 9. 4. 2027 (T-1)');
  await page.getByRole('button', { name: 'Potvrdit příjezd' }).click();
  await expect(page.getByText('Příjezd potvrzen.')).toBeVisible();

  // 12. FR-11, AC-15 – odbavení v den koncertu; ukončení
  await prejit(page, '2027-04-09T18:30');
  await role(page, 'OBSLUHA');
  await jdi(page, '/odbaveni');
  await expect(page.getByTestId('prislo')).toHaveText('0');
  await page.getByLabel('Hledat podle jména nebo kódu').fill('testova'); // bez diakritiky
  await page.locator('tr', { hasText: 'Jana Testová' }).getByRole('button', { name: 'Označit příchod' }).click();
  await expect(page.getByTestId('prislo')).toHaveText('2');
  await page.getByLabel('Hledat podle jména nebo kódu').fill(kod.toLowerCase());
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await snimek(page, 'ts01-12-odbaveni');
  await prejit(page, '2027-04-09T22:00');
  await role(page, 'KOORDINATOR');
  await jdi(page, `/koncerty/${id}`);
  await page.getByRole('button', { name: 'Ukončit koncert' }).click();
  await expect(page.locator('h1 .stitek')).toHaveText('Ukončeno');

  // 13. FR-12, AC-16, AC-17 – import CSV, náklady, výplata, předání
  await page.getByLabel('Soubor CSV z pokladního systému').setInputFiles({
    name: 'pokladna.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('datum;typ;castka\n2027-04-09;VSTUPNE;3000\n2027-04-09;VSTUPNE;2000\n2027-04-09;TRZBA;17500\n'),
  });
  await expect(page.getByText('Data z pokladního systému naimportována.')).toBeVisible();
  await expect(page.locator('#vyu-vstupne')).toHaveValue('5000');
  await page.locator('#vyu-naklady_suroviny').fill('6000');
  await page.locator('#vyu-jidlo_kapela').fill('800');
  await expect(page.getByText(/Honorář podle dohody \(80 % ze vstupného\)/)).toContainText(kc('4 000'));
  await page.getByRole('button', { name: 'Uložit vyúčtování' }).click();
  await expect(page.locator('#vyu-castka')).toHaveValue('4000');
  await expect(page.getByRole('button', { name: 'Předat ke kontrole' })).toBeDisabled(); // AC-17
  await page.locator('#vyu-doklad').fill('VYP-2027-041');
  await page.getByRole('button', { name: 'Zaevidovat výplatu' }).click();
  await page.getByRole('button', { name: 'Předat ke kontrole' }).click();
  await expect(page.getByText('Vyúčtování čeká na kontrolu majitelem.')).toBeVisible();

  // 14. FR-13, AC-18 – majitel schválí
  await role(page, 'MAJITEL');
  await jdi(page, '/ke-kontrole');
  await page.getByRole('link', { name: /Těsto Band/ }).click();
  await page.getByRole('button', { name: 'Schválit' }).click();
  await expect(page.getByText('Vyúčtování je uzavřené a nelze ho upravit.')).toBeVisible();
  await expect(page.locator('h1 .stitek')).toHaveText('Vyúčtováno');
  await role(page, 'KOORDINATOR');
  await expect(page.locator('#vyu-vstupne')).toHaveCount(0); // žádná editovatelná pole
  await expect(page.getByText('Výsledek koncertu', { exact: true })).toBeVisible();
  await snimek(page, 'ts01-14-vyuctovano');
});
