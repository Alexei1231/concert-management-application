/** Společné pomocné funkce doménové vrstvy. */
import type { Chyba, Dohoda, Kapela, Koncert, Stav, Vysledek } from './types';

export function chyba(text: string, pole?: string[], kod?: string): Chyba {
  return { ok: false, chyba: text, ...(pole ? { pole } : {}), ...(kod ? { kod } : {}) };
}

export function ok(state: Stav): Vysledek;
export function ok<D>(state: Stav, data: D): Vysledek<D>;
export function ok<D>(state: Stav, data?: D): Vysledek<D | undefined> {
  return { ok: true, state, data };
}

export function najitKoncert(stav: Stav, id: string): Koncert | undefined {
  return stav.koncerty.find((k) => k.id === id);
}

export function najitKapelu(stav: Stav, id: string): Kapela | undefined {
  return stav.kapely.find((k) => k.id === id);
}

export function upravitKoncert(stav: Stav, id: string, zmena: Partial<Koncert>): Stav {
  return { ...stav, koncerty: stav.koncerty.map((k) => (k.id === id ? { ...k, ...zmena } : k)) };
}

export function upravitKapelu(stav: Stav, id: string, zmena: Partial<Kapela>): Stav {
  return { ...stav, kapely: stav.kapely.map((k) => (k.id === id ? { ...k, ...zmena } : k)) };
}

export function upravitDohodu(stav: Stav, id: string, zmena: Partial<Dohoda>): Stav {
  return { ...stav, dohody: stav.dohody.map((d) => (d.id === id ? { ...d, ...zmena } : d)) };
}

/** Aktuální (nejvyšší verze) dohoda koncertu. */
export function aktualniDohoda(stav: Stav, koncertId: string): Dohoda | undefined {
  return stav.dohody
    .filter((d) => d.koncert_id === koncertId)
    .reduce<Dohoda | undefined>((max, d) => (!max || d.verze > max.verze ? d : max), undefined);
}

/** Poslední podepsaná dohoda koncertu (platná dohoda s kapelou). */
export function podepsanaDohoda(stav: Stav, koncertId: string): Dohoda | undefined {
  return stav.dohody
    .filter((d) => d.koncert_id === koncertId && d.stav === 'PODEPSANA')
    .reduce<Dohoda | undefined>((max, d) => (!max || d.verze > max.verze ? d : max), undefined);
}

/** Probíhá převod na náhradní kapelu (FR-07): aktuální dohoda je verze > 1 a ještě není podepsaná. */
export function probihaNahrada(stav: Stav, koncertId: string): boolean {
  const d = aktualniDohoda(stav, koncertId);
  return !!d && d.verze > 1 && d.stav !== 'PODEPSANA' && d.stav !== 'ODMITNUTA';
}

export function nazevKapely(stav: Stav, kapelaId: string): string {
  return najitKapelu(stav, kapelaId)?.nazev ?? 'kapela';
}
