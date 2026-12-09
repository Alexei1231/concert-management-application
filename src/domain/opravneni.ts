/**
 * NFR-02 – přístup podle rolí, matice oprávnění CLAUDE.md kap. 6.3.
 * Z-01: místo přihlášení je přepínač rolí; oprávnění se kontrolují v doménové vrstvě i v UI.
 * Externí účastníci (Kapela, Host) se neprokazují rolí, ale jednorázovým tokenem (NFR-10).
 */
import type { Aktor, Chyba, Role } from './types';

export type Akce =
  | 'PROCES_SJEDNANI' // poptávka, prověření, termíny, dohoda (návrh)
  | 'CIST_SJEDNANI'
  | 'SCHVALIT_DOHODU'
  | 'CIST_DOHODU'
  | 'NAHRADA_ZRUSENI'
  | 'TELEFONICKA_REZERVACE'
  | 'CIST_SEZNAM_HOSTU'
  | 'ODBAVENI'
  | 'VYUCTOVANI'
  | 'CIST_VYUCTOVANI'
  | 'SCHVALIT_VYUCTOVANI'
  | 'UKONCIT_KONCERT'
  | 'HISTORIE_ZPRAVY'
  | 'SPRAVA_KAPEL';

export const MATICE: Record<Akce, readonly Role[]> = {
  PROCES_SJEDNANI: ['KOORDINATOR'],
  CIST_SJEDNANI: ['KOORDINATOR', 'MAJITEL'],
  SCHVALIT_DOHODU: ['MAJITEL'],
  CIST_DOHODU: ['KOORDINATOR', 'MAJITEL'],
  NAHRADA_ZRUSENI: ['KOORDINATOR'],
  TELEFONICKA_REZERVACE: ['KOORDINATOR', 'OBSLUHA'],
  CIST_SEZNAM_HOSTU: ['KOORDINATOR', 'MAJITEL', 'KUCHYNE', 'OBSLUHA'],
  ODBAVENI: ['KOORDINATOR', 'OBSLUHA'],
  VYUCTOVANI: ['KOORDINATOR'],
  CIST_VYUCTOVANI: ['KOORDINATOR', 'MAJITEL'],
  SCHVALIT_VYUCTOVANI: ['MAJITEL'],
  UKONCIT_KONCERT: ['KOORDINATOR'],
  HISTORIE_ZPRAVY: ['KOORDINATOR', 'MAJITEL'],
  SPRAVA_KAPEL: ['KOORDINATOR'],
};

export const PRISTUP_ODEPREN = 'Přístup odepřen';

export function smi(role: Role | undefined, akce: Akce): boolean {
  return !!role && MATICE[akce].includes(role);
}

/** Vrátí chybu „Přístup odepřen“, pokud aktér akci nesmí provést; jinak null. */
export function overit(kdo: Aktor, akce: Akce): Chyba | null {
  if (kdo.typ === 'UZIVATEL' && smi(kdo.role, akce)) return null;
  return { ok: false, chyba: PRISTUP_ODEPREN, kod: 'PRISTUP_ODEPREN' };
}
