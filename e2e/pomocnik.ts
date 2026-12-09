import { expect, type Page } from '@playwright/test';

export type RoleId = 'KOORDINATOR' | 'MAJITEL' | 'KUCHYNE' | 'OBSLUHA';

/** Otevře aplikaci s čistými demo daty (nový kontext = prázdný localStorage → seed). */
export async function start(page: Page) {
  page.on('dialog', (d) => d.accept());
  await page.goto('/');
  await expect(page.getByText('Simulovat datum:')).toBeVisible();
}

export async function role(page: Page, r: RoleId) {
  await page.selectOption('#role', r);
}

/** Simulovat datum → Přejít na… (místní čas Praha, 'YYYY-MM-DDTHH:MM'). */
export async function prejit(page: Page, kdy: string) {
  await page.getByLabel('Přejít na datum a čas').fill(kdy);
  await page.getByRole('button', { name: 'Přejít na…' }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
}

export async function jdi(page: Page, cesta: string) {
  await page.goto(`/#${cesta}`);
}

/** Otevře odkaz z nejnovějšího odeslaného e-mailu s daným předmětem (simulace kliknutí v e-mailu). */
export async function otevritOdkazZEmailu(page: Page, predmet: string | RegExp) {
  await role(page, 'KOORDINATOR');
  await jdi(page, '/zpravy');
  const zprava = page.locator('article.zprava', { hasText: predmet }).first();
  await expect(zprava).toBeVisible();
  await zprava.getByRole('link', { name: /otevřít/ }).click();
}

/** Otevře detail koncertu podle názvu kapely, vrátí jeho id. */
export async function detail(page: Page, kapela: string): Promise<string> {
  await role(page, 'KOORDINATOR');
  await jdi(page, '/koncerty');
  await page.getByRole('link', { name: kapela, exact: true }).first().click();
  await expect(page).toHaveURL(/#\/koncerty\//);
  return page.url().split('/').pop()!;
}

export async function snimek(page: Page, nazev: string) {
  await page.screenshot({ path: `docs/screenshots/${nazev}.png`, fullPage: true });
}

/** Částka v Kč; Intl odděluje tisíce nezlomitelnou mezerou, proto libovolná mezera. */
export const kc = (n: string) => new RegExp(n.split(' ').join('[\\s\\u00a0\\u202f]') + '[\\s\\u00a0]Kč');
