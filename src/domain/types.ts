/**
 * Datový model podle analytického zadání Ú5 (CLAUDE.md kap. 9).
 * Identifikátory bez diakritiky; popisky pro UI jsou v `popisky.ts`.
 * Rozšíření oproti Ú5 jsou označena komentářem a zapsána v docs/NESOULADY.md.
 */

export type Role = 'MAJITEL' | 'KOORDINATOR' | 'KUCHYNE' | 'OBSLUHA';

export interface Uzivatel {
  id: string;
  jmeno: string;
  email: string;
  role: Role;
  aktivni: boolean;
}

export type VysledekProvereni = 'NEPROVERENA' | 'VYHOVUJE' | 'NEVYHOVUJE';

export interface KriteriaProvereni {
  zanr: boolean;
  reference: boolean;
  honorar: boolean;
  poznamka?: string;
}

export interface Kapela {
  id: string;
  nazev: string;
  kontaktni_osoba?: string;
  email: string;
  telefon?: string;
  zanr?: string;
  odkaz_ukazky?: string;
  reference?: string;
  vysledek_provereni: VysledekProvereni;
  nahradni: boolean;
  kriteria?: KriteriaProvereni;
}

export type StavKoncertu =
  | 'POPTAVKA'
  | 'PROVERENO'
  | 'KE_SCHVALENI'
  | 'ODESLANO_K_PODPISU'
  | 'SJEDNANO'
  | 'NESJEDNANO'
  | 'ZRUSENO'
  | 'UKONCENO'
  | 'VYUCTOVANO';

export interface Koncert {
  id: string;
  kapela_id: string;
  pozadovany_termin_poznamka?: string;
  /** ISO datum, 1–5 */
  nabidnute_terminy: string[];
  /** ISO datum, po výběru kapelou */
  datum?: string;
  /** 'HH:MM' */
  cas_zacatku?: string;
  /** 'HH:MM', ≤ 22:00 */
  cas_konce?: string;
  kapacita: number;
  stav: StavKoncertu;
  /** ISO datetime = datum − 2 dny, 00:00 Europe/Prague */
  uzaverka_rezervaci?: string;
  rezervace_uzavreny: boolean;
  duvod_zruseni?: string;
  storno_castka?: number;
  verejny_odkaz?: string;
  /** Rozšíření (R-06): token odkazu pro výběr termínu kapelou (FR-03). */
  nabidka_token?: string;
  /** Rozšíření (R-06): okamžik odeslání nabídky termínů (pro UC02 alt. 2a). */
  nabidka_odeslana_kdy?: string;
  /** Rozšíření (R-06): odkaz pro výběr termínu už byl použit. */
  nabidka_token_pouzit?: boolean;
  /** Rozšíření: kdy byla poptávka zaevidována (pro řazení a audit). */
  vytvoreno_kdy: string;
}

export type StavDohody = 'NAVRH' | 'KE_SCHVALENI' | 'SCHVALENA' | 'ODESLANA' | 'PODEPSANA' | 'ODMITNUTA';

export interface Dohoda {
  id: string;
  koncert_id: string;
  kapela_id: string;
  verze: number;
  cas_prijezdu: string;
  cas_zacatku: string;
  cas_konce: string;
  technicke_zajisteni: string;
  /** 0–100; null = nevyplněno */
  honorar_procento: number | null;
  storno_podminky: string;
  /** R-03: storno částka v Kč; null = nevyplněno */
  storno_castka: number | null;
  stav: StavDohody;
  komentar_majitele?: string;
  schvalil_id?: string;
  schvaleno_kdy?: string;
  podepsano_kdy?: string;
  token?: string;
  token_pouzit?: boolean;
}

export type TypMilniku = 'T7' | 'T1';
export type VysledekMilniku = 'CEKA' | 'POTVRZENO' | 'BEZ_ODPOVEDI' | 'VYRESENO_NAHRADOU';

export interface Milnik {
  id: string;
  koncert_id: string;
  typ: TypMilniku;
  odeslano_kdy: string;
  lhuta_odpovedi: string;
  potvrzeno_kdy?: string;
  vysledek: VysledekMilniku;
  token: string;
  /** Rozšíření: kapela, které byla žádost poslána (kvůli převodu na náhradní kapelu). */
  kapela_id: string;
}

export type StavRezervace = 'POTVRZENA' | 'ZRUSENA_HOSTEM' | 'ZRUSENA_KONCERTEM';
export type KanalRezervace = 'ONLINE' | 'TELEFON';

export interface Rezervace {
  id: string;
  koncert_id: string;
  /** 6 znaků, unikátní */
  kod: string;
  jmeno: string;
  telefon: string;
  email: string;
  /** 1–8 */
  pocet_osob: number;
  kanal: KanalRezervace;
  stav: StavRezervace;
  prisel: boolean;
  souhlas_gdpr: true;
  vytvoreno_kdy: string;
  token_zruseni: string;
  anonymizovano?: boolean;
}

/** Datový objekt TO-BE „Seznam hostů (počet osob, kontakty)“ – vzniká při uzávěrce (FR-10). */
export interface SeznamHostu {
  id: string;
  koncert_id: string;
  vytvoreno_kdy: string;
  pocet_rezervaci: number;
  soucet_osob: number;
}

export type StavVyuctovani = 'ROZPRACOVANO' | 'KE_KONTROLE' | 'VRACENO' | 'UZAVRENO';

export interface Vyuctovani {
  id: string;
  koncert_id: string;
  vstupne: number;
  trzba: number;
  naklady_suroviny: number;
  jidlo_kapela: number;
  /** vypočtené (kap. 8.6) */
  honorar: number;
  /** vypočtené (kap. 8.6) */
  vysledek: number;
  zdroj_dat: 'IMPORT' | 'RUCNE';
  doklad_vyplaty?: string;
  vyplaceno_kdy?: string;
  castka_vyplaty?: number;
  stav: StavVyuctovani;
  komentar_majitele?: string;
  zkontroloval_id?: string;
  uzavreno_kdy?: string;
}

export type TypNotifikace =
  | 'POTVRZENI_REZERVACE'
  | 'ZRUSENI'
  | 'MILNIK'
  | 'ODMITNUTI'
  | 'DOHODA'
  | 'NABIDKA_TERMINU'
  | 'STORNO'
  | 'SEZNAM_HOSTU'
  | 'UPOZORNENI';

export interface Notifikace {
  id: string;
  typ: TypNotifikace;
  prijemce: string;
  kanal: 'EMAIL';
  predmet: string;
  text: string;
  /** Hash cesta v aplikaci, např. '/kapela/<token>' */
  odkaz?: string;
  koncert_id?: string;
  rezervace_id?: string;
  odeslano_kdy: string;
  stav_doruceni: 'ODESLANO';
}

export type EntitaAuditu = 'KONCERT' | 'DOHODA' | 'VYUCTOVANI' | 'REZERVACE' | 'MILNIK';

/** NFR-04: append-only */
export interface AuditZaznam {
  id: string;
  entita: EntitaAuditu;
  entita_id: string;
  puvodni_stav?: string;
  novy_stav: string;
  /** prázdné = systém (časovač), 'KAPELA' / 'HOST' = externí účastník přes token */
  uzivatel_id?: string;
  cas: string;
  poznamka?: string;
  /** pro filtrování historie u koncertu */
  koncert_id?: string;
}

/** Celý stav aplikace (persistovaný v localStorage). */
export interface Stav {
  verze: 1;
  /** Aktuální simulovaný čas (ISO, UTC) – CLAUDE.md kap. 8.4 */
  ted: string;
  /** Do kdy už scheduler vyhodnotil časovače (ISO) */
  vyhodnoceno_do: string;
  uzivatele: Uzivatel[];
  kapely: Kapela[];
  koncerty: Koncert[];
  dohody: Dohoda[];
  milniky: Milnik[];
  rezervace: Rezervace[];
  seznamy_hostu: SeznamHostu[];
  vyuctovani: Vyuctovani[];
  notifikace: Notifikace[];
  audit: AuditZaznam[];
}

/**
 * Kdo provádí akci. Interní role (přepínač rolí, Z-01), externí účastníci přes token,
 * nebo systém (časovač).
 */
export type Aktor =
  | { typ: 'UZIVATEL'; role: Role; uzivatel_id: string }
  | { typ: 'KAPELA' }
  | { typ: 'HOST' }
  | { typ: 'SYSTEM' };

/** Výsledek doménové funkce (CLAUDE.md kap. 8.3) – validace nevyhazuje výjimky. */
export type Vysledek<D = undefined> =
  | { ok: true; state: Stav; data: D }
  | { ok: false; chyba: string; pole?: string[]; kod?: string };

export type Chyba = Extract<Vysledek, { ok: false }>;
